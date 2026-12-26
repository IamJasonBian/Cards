import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Minus, Plus } from "lucide-react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";

// Continuous-scroll PDF reader on pdf.js. The document loads by HTTP range
// requests, so a jump fetches only the pages it shows; pages render as the
// scroll reaches them and carry a selectable text layer.

type Pdfjs = typeof import("pdfjs-dist");

let pdfjsPromise: Promise<Pdfjs> | undefined;
function loadPdfjs(): Promise<Pdfjs> {
  pdfjsPromise ??= import("pdfjs-dist").then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url
    ).toString();
    return pdfjs;
  });
  return pdfjsPromise;
}

const GAP = 12; // px between pages
const ZOOMS = [0.75, 1, 1.25, 1.5, 2];

function PdfPage({
  pdfjs,
  pdf,
  n,
  width,
  height,
}: {
  pdfjs: Pdfjs;
  pdf: PDFDocumentProxy;
  n: number;
  width: number;
  height: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    let task: RenderTask | undefined;
    // Short delay so pages scrolled straight past are never rendered.
    const timer = setTimeout(() => {
      void (async () => {
        const page = await pdf.getPage(n);
        const canvas = canvasRef.current;
        const textDiv = textRef.current;
        if (cancelled || !canvas || !textDiv) return;
        const raw = page.getViewport({ scale: 1 });
        const scale = Math.min(width / raw.width, height / raw.height);
        const viewport = page.getViewport({ scale });
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        task = page.render({
          canvas,
          viewport,
          transform: dpr === 1 ? undefined : [dpr, 0, 0, dpr, 0, 0],
        });
        await task.promise;
        if (cancelled) return;
        textDiv.replaceChildren();
        textDiv.style.setProperty("--total-scale-factor", String(scale));
        await new pdfjs.TextLayer({
          textContentSource: page.streamTextContent(),
          container: textDiv,
          viewport,
        }).render();
      })().catch(() => {
        // Cancelled renders reject; a failed page just stays blank.
      });
    }, 80);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      task?.cancel();
    };
  }, [pdfjs, pdf, n, width, height]);

  return (
    <div
      className="absolute left-1/2 -translate-x-1/2 bg-white shadow-sm overflow-hidden"
      style={{ top: (n - 1) * (height + GAP), width, height }}
    >
      <canvas ref={canvasRef} className="block" />
      <div ref={textRef} className="pdfTextLayer" />
    </div>
  );
}

export function PdfReader({
  url,
  page,
  jumpSeq,
  onVisiblePage,
  onError,
}: {
  url: string;
  page: number;
  // Bumped by the parent on an explicit jump; scroll-driven page changes
  // leave it alone so they never fight the scroll position.
  jumpSeq: number;
  onVisiblePage: (page: number) => void;
  onError: () => void;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [loaded, setLoaded] = useState<{
    pdfjs: Pdfjs;
    pdf: PDFDocumentProxy;
    ratio: number; // page height / width
  } | null>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [scrollTop, setScrollTop] = useState(0);
  const pageRef = useRef(page);
  pageRef.current = page;

  useEffect(() => {
    let cancelled = false;
    let task: { destroy(): Promise<void> } | undefined;
    void (async () => {
      const pdfjs = await loadPdfjs();
      if (cancelled) return;
      // Range-only loading: fetch what is read, not the whole book.
      const loading = pdfjs.getDocument({ url, disableAutoFetch: true, disableStream: true });
      task = loading;
      const doc = await loading.promise;
      const first = (await doc.getPage(1)).getViewport({ scale: 1 });
      if (!cancelled) setLoaded({ pdfjs, pdf: doc, ratio: first.height / first.width });
    })().catch(() => {
      if (!cancelled) onError();
    });
    return () => {
      cancelled = true;
      void task?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const width = Math.max(200, Math.floor((boxWidth - 24) * zoom));
  const height = loaded ? Math.round(width * loaded.ratio) : 0;
  const row = height + GAP;
  const count = loaded?.pdf.numPages ?? 0;

  // Explicit jumps, first load, and any layout change (zoom, resize) put the
  // current page back at the top.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && row > GAP) el.scrollTop = (pageRef.current - 1) * row;
  }, [jumpSeq, row]);

  function handleScroll(): void {
    const el = scrollRef.current;
    if (!el || row <= GAP) return;
    setScrollTop(el.scrollTop);
    const visible = Math.min(count, Math.floor((el.scrollTop + el.clientHeight / 3) / row) + 1);
    if (visible !== pageRef.current) onVisiblePage(visible);
  }

  const viewH = scrollRef.current?.clientHeight ?? 0;
  const first = Math.max(1, Math.floor(scrollTop / row));
  const last = Math.min(count, Math.ceil((scrollTop + viewH) / row) + 1);
  const visible: number[] = [];
  if (loaded && row > GAP) for (let n = first; n <= last; n++) visible.push(n);

  const zoomIdx = ZOOMS.indexOf(zoom);
  const zoomBtn =
    "p-1 rounded hover:bg-slate-200 disabled:opacity-30 cursor-pointer";

  return (
    <div className="relative flex-1 min-w-0">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="h-[75vh] overflow-auto bg-slate-200/60 border border-slate-900/10"
        style={{ "--scale-round-x": "1px", "--scale-round-y": "1px" } as CSSProperties}
      >
        {loaded ? (
          <div className="relative mx-auto" style={{ height: count * row, minWidth: width }}>
            {visible.map((n) => (
              <PdfPage key={n} pdfjs={loaded.pdfjs} pdf={loaded.pdf} n={n} width={width} height={height} />
            ))}
          </div>
        ) : (
          <div className="p-4 text-xs text-slate-500">Loading PDF…</div>
        )}
      </div>
      {/* Fixed light colors: the control always sits on the white page. */}
      <div
        className="absolute top-2 right-5 flex items-center gap-0.5 px-1 py-0.5 rounded-lg text-[11px] shadow"
        style={{ background: "#fff", color: "#334155", border: "1px solid #cbd5e1" }}
      >
        <button
          onClick={() => setZoom(ZOOMS[zoomIdx - 1])}
          disabled={zoomIdx <= 0}
          className={zoomBtn}
          aria-label="Zoom out"
        >
          <Minus size={12} />
        </button>
        <span className="w-9 text-center">{Math.round(zoom * 100)}%</span>
        <button
          onClick={() => setZoom(ZOOMS[zoomIdx + 1])}
          disabled={zoomIdx >= ZOOMS.length - 1}
          className={zoomBtn}
          aria-label="Zoom in"
        >
          <Plus size={12} />
        </button>
      </div>
    </div>
  );
}
