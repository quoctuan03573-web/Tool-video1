export interface OpeningRect {x:number;y:number;width:number;height:number}
/** Coordinates are normalized to the template's 1080 x 1920 design canvas. */
export const OPENING_HERO_LAYOUT=Object.freeze({left:72,titleTop:244,titleHeight:132,top:400,width:936,height:640,infoTop:1080,infoHeight:400});
export function assertOpeningHeroGeometry(image:OpeningRect,info:OpeningRect,naturalWidth:number,naturalHeight:number){
  if(![image.x,image.y,image.width,image.height,info.x,info.y,info.width,info.height,naturalWidth,naturalHeight].every(Number.isFinite)||naturalWidth<=0||naturalHeight<=0)throw Error('OpeningHero requires loaded image dimensions and finite layout geometry.');
  if(image.width<864||image.height<500)throw Error('Opening image is too small: use the large OpeningHero area, not a 320px thumbnail/card.');
  if(image.x<60||image.x+image.width>1020||image.y<250||image.y>500||image.y+image.height>1120)throw Error('Opening image must occupy the upper main area inside the safe frame.');
  if(Math.abs(image.x+image.width/2-540)>6)throw Error('Opening illustration must be horizontally centered.');
  const scale=Math.min(image.width/naturalWidth,image.height/naturalHeight);
  if(naturalWidth*scale<600||naturalHeight*scale<320)throw Error('Opening subject would be too small after contain fitting. Recompose the illustration with a tighter, preferably 3:2 landscape framing; never stretch it.');
  if(info.y<image.y+image.height+24||info.x<60||info.x+info.width>1020||info.width<864||info.height<=0||info.y+info.height>1480)throw Error('Opening information must be below the large image with a gap, above subtitles; side-by-side thumbnail cards are not allowed.');
}
export function assertOpeningTitleGeometry(title:OpeningRect,lines:OpeningRect[],image:OpeningRect){
  if(!lines.length||lines.length>2||![title,...lines].every(r=>[r.x,r.y,r.width,r.height].every(Number.isFinite)))throw Error('Opening video title requires one or two measured lines.');
  if(title.y<230||title.y+title.height>image.y-16||title.x<60||title.x+title.width>1020||Math.abs(title.x+title.width/2-540)>6)throw Error('Opening video title must be centered ABOVE the illustration, with a clear gap.');
  for(const line of lines)if(Math.abs(line.x+line.width/2-540)>6||line.y<title.y-1||line.y+line.height>title.y+title.height+1)throw Error('Every opening title line must be centered and fit above the image; shorten a long title instead of overlapping it.');
}
