import React,{createContext,useContext} from 'react';
type Surface={background:string;border:string};
const bank=(colors:string[],border:string):readonly Surface[]=>colors.map(background=>({background,border}));
export const PAPER_SURFACE_PALETTES={
 plain:bank(['#FFFDF8'],'#BCC8BC'),soft:bank(['#F2F5EF'],'#BCC8BC'),
 info:bank(["#BFDBFF", "#A8ECEF", "#D1C8FF", "#B3EAD8", "#E6CAFA", "#B6E4FF", "#C0F0E5", "#D9D3FF"],'#5D8EB9'),
 note:bank(["#FFE39A", "#FFD1B1", "#E6C9F8", "#C3E6F2", "#F4DBAE", "#FFEBAE", "#F8CEE2", "#DCD5FA"],'#B38B45'),
 warning:bank(["#FFD19F", "#FFE382", "#FFC4AC", "#F6C7D5", "#F5D19C", "#FFE4B5", "#FFD5BD", "#F9D2CD"],'#B57840'),
 danger:bank(["#F8BFCB", "#EDC3E0", "#FFC5B8", "#E0C6E4", "#F3C9AA", "#F8CCD7", "#E7CAEC", "#F9D1C4"],'#B77386'),
 success:bank(["#B8E9C9", "#DBEF9E", "#A5E9D7", "#CEE4A8", "#B6E9E9", "#C5F0C7", "#D4ECC0", "#AEE8D6"],'#57977B'),
 quote:bank(["#D8C4FA", "#F1C6E4", "#C8C8F8", "#EBCAEA", "#C6DAF7", "#E8CEFB", "#D6CCF9", "#F5D2E6"],'#9779BB'),
 data:bank(["#AEE3DC", "#BFDDF8", "#C8E8B2", "#B5E1F1", "#CCD0F5", "#C2F0E1", "#C7E9F8", "#D8E9BC"],'#5B989F'),
} as const;
export type PaperTone=keyof typeof PAPER_SURFACE_PALETTES;
export type PaperVariant=0|1|2|3|4|5|6|7;
export const PAPER_SURFACES=Object.fromEntries(Object.entries(PAPER_SURFACE_PALETTES).map(([tone,colors])=>[tone,colors[0]])) as Record<PaperTone,Surface>;
export const PaperSurfaceContext=createContext<PaperTone>('plain');
export const PaperSurfaceSeedContext=createContext('');
export function surfaceForRole(role?:string):PaperTone{return ({label:'info',explanation:'info',note:'note',quote:'quote',list:'data',cta:'success'} as Record<string,PaperTone>)[role??'']??'plain';}
export function surfaceText(children:React.ReactNode):string{return React.Children.toArray(children).map(child=>typeof child==='string'||typeof child==='number'?String(child):React.isValidElement<{children?:React.ReactNode}>(child)?surfaceText(child.props.children):'').join(' ');}
export function selectPaperSurface(tone:PaperTone,seed='',variant?:PaperVariant){
 const colors=PAPER_SURFACE_PALETTES[tone];
 if(variant!==undefined&&(!Number.isInteger(variant)||variant<0||variant>=colors.length))throw Error('PaperCard variant must be an available palette index (0–7 for semantic tones, 0 for neutrals).');
 let hash=2166136261;for(const char of seed){hash^=char.codePointAt(0)!;hash=Math.imul(hash,16777619)>>>0;}
 const index=variant??(seed?hash%colors.length:0);return {tone,variant:index,...colors[index]};
}
export function usePaperSurface(tone?:PaperTone,variant?:PaperVariant,seed=''){
 const inherited=useContext(PaperSurfaceContext),contextSeed=useContext(PaperSurfaceSeedContext);
 const resolved=tone===undefined||tone==='soft'?(inherited==='plain'?(tone??'plain'):inherited):tone;
 return selectPaperSurface(resolved,contextSeed+'|'+seed,variant);
}
