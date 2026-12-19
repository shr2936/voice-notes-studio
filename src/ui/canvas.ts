import { useEffect, useState, type RefObject } from 'react';

/** Matches the backing store to CSS size and pixel ratio, and returns a cleared context. */
export function prepare(canvas: HTMLCanvasElement) {
  const ratio = window.devicePixelRatio || 1;
  const { clientWidth: width, clientHeight: height } = canvas;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const context = canvas.getContext('2d')!;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  return { context, width, height };
}

export function drawBar(context: CanvasRenderingContext2D, x: number, width: number, height: number, level: number) {
  const bar = Math.max(2, level * height);
  context.fillRect(x, (height - bar) / 2, width, bar);
}

export const cssColor = (element: Element, name: string) => getComputedStyle(element).getPropertyValue(name).trim();

/** Changes whenever a canvas must be repainted for layout or theme reasons. */
export function useRepaintKey(ref: RefObject<HTMLCanvasElement>, theme: string) {
  const [size, setSize] = useState('');
  const [scheme, setScheme] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setSize(`${entry!.contentRect.width}x${entry!.contentRect.height}`),
    );
    observer.observe(ref.current!);
    const query = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setScheme((n) => n + 1);
    query.addEventListener('change', onChange);
    return () => {
      observer.disconnect();
      query.removeEventListener('change', onChange);
    };
  }, [ref]);
  return `${size}|${theme}|${scheme}`;
}
