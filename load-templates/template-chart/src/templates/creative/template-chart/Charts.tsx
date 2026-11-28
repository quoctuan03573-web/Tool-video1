import React from 'react';
import type {Item, Visual} from './types';
import {progress, stateAt} from './motion';
import {DataNumber,numberTransition,ease,focusAmount} from './dataMotion';
import {wrapText,SvgLabel} from './typography';

type ChartProps = {visual: Visual; time: number; width: number; height: number};
const INK = '#25352E';
const GRID = '#DBE4E0';
const PALETTE = ['#BC623D', '#377F83', '#5269A0', '#8A629B', '#9B793E', '#4C855E'];
const format = (value: number, decimals = 0) => value.toFixed(decimals);

export function valueDecimals(item:Item,visual:Visual) {
  if(item.decimals!==undefined||visual.decimals!==undefined)return item.decimals??visual.decimals??0;
  const targets=[item.value??0,...(visual.threshold===undefined?[]:[visual.threshold]),...(item.keyframes??[]).flatMap(k=>k.value===undefined?[]:[k.value])];
  for(let digits=0;digits<=8;digits++)if(targets.every(value=>Math.abs(Number(value.toFixed(digits))-value)<1e-9))return digits;
  return 8;
}
function bounds(visual: Visual) {
  const values = visual.items.flatMap(item => [item.value ?? 0,
    ...(item.keyframes ?? []).flatMap(frame => frame.value === undefined ? [] : [frame.value])]);
  const min = visual.minValue ?? Math.min(0, ...values);
  const max = visual.maxValue ?? Math.max(1, ...values);
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min
    || values.some(value => value < min || value > max || !Number.isFinite(value))) {
    throw Error('Chart bounds must be finite and contain every data value.');
  }
  return {min, max};
}

export function tickDecimals(min:number,max:number,requested=0) {
  const step=(max-min)/4;
  for(let digits=requested;digits<=8;digits++) {
    const ticks=Array.from({length:5},(_,i)=>(min+step*i).toFixed(digits));
    if(new Set(ticks).size===5 && ticks.every((tick,i)=>Math.abs(Number(tick)-(min+step*i))<=Math.abs(step)*1e-6))return digits;
  }
  throw Error('AXIS_PRECISION: numeric range cannot be displayed distinctly.');
}
const Label: React.FC<{text:string;x:number;y:number;width?:number;limit?:number;anchor?:'start'|'middle'|'end';size?:number}> =
  ({text,x,y,width=400,anchor='start'})=><SvgLabel text={text} x={x} y={y} width={width} align={anchor}/>;

function chartColor(item: Item, series: string[]) {
  return item.color ?? PALETTE[Math.max(0, series.indexOf(item.series ?? '')) % PALETTE.length];
}

/** Individual items enter only at their own narration cue. Values and ranks may update in place. */
export const Bars: React.FC<ChartProps> = ({visual, time, width, height}) => {
  const range = bounds(visual);
  const series = [...new Set(visual.items.map(item => item.series ?? ''))];
  const categories = [...new Set(visual.items.map(item => item.label))];
  const grouped = series.length > 1;
  const count = grouped ? categories.length : visual.items.length;
  const vertical = visual.orientation === 'vertical';
  const labelHeight=Math.max(39,...visual.items.map(item=>wrapText(item.label+(grouped?' · '+item.series:''),vertical ? (width-120)/count/series.length-12 : width-150,'label').height));
  const plot = {x: 80, y: 40, width: width - 200, height: height - (vertical ? labelHeight+100 : 105)};
  if (visual.items.length > 10 || width < 380 || height < 250
    || (vertical && plot.width / count < 95) || (!vertical && plot.height / count / series.length < 70)) {
    throw Error('Bar chart is too dense for this region. Split it or enlarge it.');
  }
  const valuePosition = (value: number) => vertical
    ? plot.y + plot.height * (1 - (value - range.min) / (range.max - range.min))
    : plot.x + plot.width * (value - range.min) / (range.max - range.min);
  const zero = valuePosition(Math.max(range.min,Math.min(range.max,0)));
  const axes=visual.axesAt===undefined?1:ease(progress(time,visual.axesAt,.55));
  const reference=visual.thresholdAt===undefined?1:ease(progress(time,visual.thresholdAt,.65));
  return <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
    {Array.from({length: 5}, (_, index) => {
      const value = range.min + (range.max - range.min) * index / 4;
      const position = valuePosition(value);
      return <g key={index} opacity={axes}>
        {vertical ? <line x1={plot.x} x2={plot.x + plot.width*axes} y1={position} y2={position} stroke={GRID}/>
          : <line x1={position} x2={position} y1={plot.y} y2={plot.y + plot.height*axes} stroke={GRID}/>}
        <text x={vertical ? plot.x - 12 : position} y={vertical ? position + 8 : plot.y + plot.height + 34}
          fontSize={22} fill={INK} textAnchor={vertical ? 'end' : 'middle'}>{format(value, tickDecimals(range.min,range.max,visual.decimals??0))}</text>
      </g>;
    })}
    {visual.items.map((item, index) => {
      const state = stateAt({...item, ease:item.ease??'smooth'}, time);
      if(item.numberMotion==='static'){
        state.value=item.keyframes?.filter(frame=>frame.at<=time&&frame.value!==undefined).pop()?.value??item.value??0;
      }
      if (!state.visible) return null;
      const rank = item.keyframes?.some(frame => frame.rank !== undefined) ? stateAt({...item,rank:index},time).rank : index;
      const slot = grouped ? categories.indexOf(item.label) : rank;
      const innerSlot = grouped ? series.indexOf(item.series ?? '') : 0;
      const seriesCount = grouped ? series.length : 1;
      const cell = (vertical ? plot.width : plot.height) / count;
      const breadth = cell / seriesCount;
      const value = state.value ?? 0;
      const position = valuePosition(value);
      const along = (vertical ? plot.x : plot.y) + slot * cell + innerSlot * breadth;
      const color = chartColor(item, series);
      const thickness = vertical ? breadth * .7 : Math.max(10, breadth - labelHeight - 26);
      return <g data-object={item.id} key={item.id} opacity={state.opacity*focusAmount(visual,time,item.id)}>
        <rect x={vertical ? along + breadth * .15 : Math.min(zero, position)}
          y={vertical ? Math.min(zero, position) : along + labelHeight + 12}
          width={vertical ? thickness : Math.abs(position - zero)}
          height={vertical ? Math.abs(position - zero) : thickness}
          rx={5} fill={color} stroke={INK} strokeWidth={state.highlight > .1 ? 3 : 0}/>
        <DataNumber x={vertical ? along + breadth / 2 : plot.x + plot.width + 20}
          y={vertical ? Math.max(33,position - 12) : along + labelHeight + 40}
          anchor={vertical ? 'middle' : 'start'} size={28} color={INK}
          text={format(value,valueDecimals(item,visual))+(item.unit??visual.unit??'')} time={time}
          {...numberTransition(item,time,valueDecimals(item,visual),item.unit??visual.unit??'')}
          effect={item.numberMotion} highlight={state.highlight}/>
        <Label text={(grouped ? `${item.label} · ${item.series}` : item.label)}
          x={vertical ? along + breadth / 2 : plot.x}
          y={vertical ? plot.y + plot.height + labelHeight/2+48 : along + labelHeight/2}
          anchor={vertical ? 'middle' : 'start'} size={vertical ? 24 : 26}
          width={vertical ? breadth-12 : width-150}/>
      </g>;
    })}
    {visual.threshold !== undefined && reference>0 && <line
      x1={vertical ? plot.x : valuePosition(visual.threshold)} x2={vertical ? plot.x + plot.width*reference : valuePosition(visual.threshold)}
      y1={vertical ? valuePosition(visual.threshold) : plot.y} y2={vertical ? valuePosition(visual.threshold) : plot.y + plot.height*reference}
      stroke={INK} strokeDasharray="7 7" strokeWidth={2}/>}
  </svg>;
};

/** Each point draws its incoming segment at its own cue. Hidden points never create a bridge. */
export const Lines: React.FC<ChartProps> = ({visual, time, width, height}) => {
  const range = bounds(visual);
  const series = [...new Set(visual.items.map(item => item.series ?? ''))];
  const sets = series.map(name => visual.items.filter(item => (item.series ?? '') === name));
  if (series.length > 3 || sets.some(items => items.length > 8) || height < 300 || width < 400) {
    throw Error('Line chart is too dense. Use at most three series with eight points per region.');
  }
  const xValues = sets.flatMap(items => items.map((item, index) => item.x ?? index));
  const xMin = Math.min(...xValues), xMax = Math.max(xMin + 1, ...xValues);
  const labelHeight=Math.max(39,...visual.items.map(item=>wrapText(item.label,(width-180)/Math.max(1,sets[0].length)-12,'label').height));
  const plot = {x: 100, y: 80, width: width - 180, height: height - 150-labelHeight};
  const xPosition = (value: number) => plot.x + (value - xMin) / (xMax - xMin) * plot.width;
  const yPosition = (value: number) => plot.y + (1 - (value - range.min) / (range.max - range.min)) * plot.height;
  return <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
    {Array.from({length: 5}, (_, index) => {
      const value = range.min + (range.max - range.min) * index / 4;
      const y = yPosition(value);
      return <g key={index}><line x1={plot.x} x2={plot.x + plot.width} y1={y} y2={y} stroke={GRID}/>
        <text x={plot.x - 12} y={y + 8} textAnchor="end" fill={INK} fontSize={24}>{format(value, tickDecimals(range.min,range.max,visual.decimals??0))}</text></g>;
    })}
    {sets.map((items, seriesIndex) => <g key={seriesIndex}>
      {items.map((item, index) => {
        const state = stateAt({...item, ease:item.ease??'smooth'}, time);
      if(item.numberMotion==='static'){
        state.value=item.keyframes?.filter(frame=>frame.at<=time&&frame.value!==undefined).pop()?.value??item.value??0;
      }
        if (!state.visible) return null;
        const x = xPosition(item.x ?? index), y = yPosition(state.value ?? 0);
        const previous = items[index - 1];
        const previousState = previous ? stateAt(previous, time) : null;
        const p = ease(progress(time, item.at, item.duration ?? .6));
        const previousX = previous ? xPosition(previous.x ?? index - 1) : x;
        const previousY = previousState ? yPosition(previousState.value ?? 0) : y;
        return <g data-object={item.id} key={item.id} opacity={state.opacity*focusAmount(visual,time,item.id)}>
          {previousState?.visible && <path d={`M ${previousX} ${previousY} L ${previousX + (x - previousX) * p} ${previousY + (y - previousY) * p}`}
            fill="none" stroke={chartColor(item, series)} strokeWidth={state.highlight > .1 ? 8 : 5}/>} 
          <circle cx={x} cy={y} r={state.highlight > .1 ? 11 : 7} fill={chartColor(item, series)}/>
          <DataNumber x={x} y={y - 18 - seriesIndex * 26} anchor="middle" size={26} color={INK}
            text={format(state.value ?? 0, valueDecimals(item,visual))+(item.unit ?? visual.unit ?? '')} time={time}
            {...numberTransition(item,time,valueDecimals(item,visual),item.unit??visual.unit??'')}
            effect={item.numberMotion??'count'} highlight={state.highlight}/>
          {seriesIndex === 0 && <Label text={item.label} x={x} y={plot.y + plot.height + labelHeight/2+32} anchor="middle" width={(width-180)/Math.max(1,sets[0].length)-12} size={24}/>}
        </g>;
      })}
      {series[seriesIndex] && items.some(item => stateAt(item, time).visible) && <g>
        <circle cx={plot.x + seriesIndex * 220} cy={20} r={7} fill={PALETTE[seriesIndex % PALETTE.length]}/>
        <Label text={series[seriesIndex]} x={plot.x + 18 + seriesIndex * 220} y={28} limit={14} size={24}/>
      </g>}
    </g>)}
  </svg>;
};

/** Reserve angular space for future items without revealing their label or amount. */
export const Donut: React.FC<ChartProps> = ({visual, time, width, height}) => {
  if (visual.items.length > 6 || height < 500 || width < 400) throw Error('Donut chart needs space for at most six labeled slices.');
  const logical = visual.items.map(item => stateAt(item, Math.max(time, item.at + (item.duration ?? .6))).value ?? 0);
  if (logical.some(value => value < 0)) throw Error('Donut slices cannot be negative.');
  const total = logical.reduce((sum, value) => sum + value, 0);
  if (!(total > 0)) throw Error('Donut chart total must be positive.');
  const radius = Math.min(width * .24, height * .24);
  const cx = width / 2, cy = radius + 45;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
    <circle cx={cx} cy={cy} r={radius} fill="none" stroke={GRID} strokeWidth={55}/>
    {visual.items.map((item, index) => {
      const state = stateAt({...item, ease:item.ease??'smooth'}, time);
      if(item.numberMotion==='static'){
        state.value=item.keyframes?.filter(frame=>frame.at<=time&&frame.value!==undefined).pop()?.value??item.value??0;
      }
      const start = offset;
      offset += logical[index] / total * circumference;
      if (!state.visible) return null;
      const value = state.value ?? 0;
      const length = Math.max(0, value / total * circumference);
      const y = cy + radius + 75 + index * 55;
      if (y + 15 > height) throw Error('Donut legend does not fit. Enlarge the region or split categories.');
      return <g data-object={item.id} key={item.id} opacity={state.opacity*focusAmount(visual,time,item.id)}>
        <circle cx={cx} cy={cy} r={radius} fill="none" stroke={item.color ?? PALETTE[index % PALETTE.length]}
          strokeWidth={state.highlight > .1 ? 67 : 55} strokeDasharray={`${length} ${circumference}`}
          strokeDashoffset={-start} transform={`rotate(-90 ${cx} ${cy})`}/>
        <circle cx={30} cy={y - 9} r={9} fill={item.color ?? PALETTE[index % PALETTE.length]}/>
        <Label text={item.label} x={54} y={y} size={27} limit={24}/>
        <text x={width - 20} y={y} textAnchor="end" fill={INK} fontSize={29} fontWeight={700}>
          {format(value / total * 100, valueDecimals(item,visual))}%
        </text>
      </g>;
    })}
  </svg>;
};

export const NumberVisual: React.FC<ChartProps> = ({visual, time, width, height}) => {
  if (visual.items.length > 4 || height / Math.max(1, visual.items.length) < 155) {
    throw Error('KPI region supports up to four readable values.');
  }
  const row = height / Math.max(1, visual.items.length);
  return <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
    {visual.items.map((item, index) => {
      const state = stateAt({...item, ease:item.ease??'smooth'}, time);
      if(item.numberMotion==='static'){
        state.value=item.keyframes?.filter(frame=>frame.at<=time&&frame.value!==undefined).pop()?.value??item.value??0;
      }
      if (!state.visible) return null;
      const labelHeight=wrapText(item.label,width-36,'label').height;
      if(labelHeight+160>row)throw Error('KPI_CAPACITY: label needs a larger panel.');
      const value = state.value ?? 0;
      const color = item.color ?? PALETTE[index % PALETTE.length];
      const maximum = visual.maxValue ?? Math.max(1, item.value ?? 1);
      const amount = Math.min(1, Math.max(0, value / maximum));
      const y = index * row;
      return <g data-object={item.id} key={item.id} opacity={state.opacity*focusAmount(visual,time,item.id)}>
        <Label text={item.label} x={18} y={y + labelHeight/2 + 8} width={width-36} size={30}/>
        <DataNumber x={18} y={y+labelHeight+100} anchor="start" size={74} color={INK}
          text={format(value,valueDecimals(item,visual))+(item.unit??visual.unit??'')} time={time}
          {...numberTransition(item,time,valueDecimals(item,visual),item.unit??visual.unit??'')}
          effect={item.numberMotion} highlight={state.highlight}/>
        <rect x={18} y={y + labelHeight + 135} width={width - 50} height={12} rx={6} fill={GRID}/>
        <rect x={18} y={y + labelHeight + 135} width={(width - 50) * amount} height={12} rx={6} fill={color}/>
        {visual.threshold !== undefined && <>
          <line x1={18 + (width - 50) * visual.threshold / maximum} x2={18 + (width - 50) * visual.threshold / maximum}
            y1={y + labelHeight + 125} y2={y + labelHeight + 155} stroke={INK} strokeWidth={3}/>
          <text x={width - 32} y={y + labelHeight + 70} textAnchor="end" fontSize={24} fill={INK}>
            {value >= visual.threshold ? '≥' : '<'} {format(visual.threshold, valueDecimals(item,visual))}
          </text>
        </>}
      </g>;
    })}
  </svg>;
};
