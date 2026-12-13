'use strict';
const ids=JSON.parse(document.querySelector('#codes').textContent);
document.querySelector('#find').addEventListener('submit',e=>{
 e.preventDefault();
 const v=document.querySelector('#code').value.trim();
 const m=v.match(/^0?([1-7])(?:[.\s-]+)?0?([1-4])$/);
 const k=m?('0'+m[1]+'.0'+m[2]):'';
 if(ids[k])location.assign(ids[k]);
 else document.querySelector('#lookup').textContent='Try the two numbers beside the code in your book, for example 02.01.';
});
