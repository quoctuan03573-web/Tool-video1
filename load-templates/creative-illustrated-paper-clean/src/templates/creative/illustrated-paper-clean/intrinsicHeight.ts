/** ResizeObserver may report zero while Remotion hides/unmounts a sequence.
 * That is a lifecycle event, not an empty active figure. */
export function readSketchHeight(element:Pick<HTMLElement,'isConnected'|'getClientRects'|'offsetHeight'|'scrollHeight'>,max:number):number|null{
 if(!element.isConnected||!element.getClientRects().length)return null;
 const height=Math.ceil(Math.max(element.offsetHeight,element.scrollHeight));
 if(height<=0||height>max)throw Error(`Sketch content height ${height}px exceeds its ${max}px budget or is empty. Reflow/split; do not crop/shrink.`);
 return height;
}
