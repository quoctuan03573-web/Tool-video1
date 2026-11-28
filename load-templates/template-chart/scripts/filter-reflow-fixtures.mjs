export function sceneFor(count=6,remove=['r2','r5']) {
  return {id:'sensor-filter',start:0,duration:8,title:'Kiểm tra cảm biến',evidence:'conceptual',
    narration:{kind:'authored-demo',text:'Quan sát tín hiệu. Loại cảm biến nhiễu. Giữ lại tín hiệu ổn định.'},
    director:{coreMeaning:'Loại đúng các cảm biến đã được xác định nhiễu.',visualIntent:'Kiểm tra bảng tín hiệu rồi thu gọn các hàng còn lại.',rationale:'Hành động trực quan giữ thứ tự, không suy diễn tính hợp lệ.',beats:[{at:0,reveal:['sensors'],why:'Quan sát các cảm biến'},{at:2,reveal:['sensors'],why:'Nhấn mạnh lỗi đã khai báo'},{at:4,reveal:['sensors'],why:'Loại và sắp xếp lại'}]},
    visuals:[{id:'sensors',type:'table',at:0,items:[],columns:[{id:'signal',label:'Tín hiệu',at:0}],rows:Array.from({length:count},(_,i)=>({id:'r'+(i+1),label:'Cảm biến '+(i+1),at:0,cells:[{column:'signal',text:'Ổn định',at:0}]}))}],
    behaviors:[{behavior:'filter-reflow',version:1,target:'sensors',remove,at:1,duration:5,inspect:true}]};
}
