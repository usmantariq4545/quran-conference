// These four slots are reserved for approved headshots. A missing or
// unavailable portrait leaves the speaker's initials in the same space.
const portraits = {
  'asif-hirani': null,
  'ahmed-khan': null,
  'shahzaib-aijaz': null,
  'khizer-khalid': null
};
for(const el of document.querySelectorAll('[data-speaker]')){
  if(!portraits[el.dataset.speaker])continue;
  const img=new Image();
  img.alt='';
  img.onload=()=>el.replaceChildren(img);
  img.src=portraits[el.dataset.speaker];
}
const view=document.querySelector('#quran');
if(location.protocol!=='file:'){
  import('./book.js')
    .then(({mount})=>mount(view,document.querySelector('#leather')))
    .catch(e=>{view.dataset.unavailable='';console.warn('Showing the still cover.',e)});
}

const dialog=document.querySelector('#registration-form');
const frame=dialog.querySelector('iframe');
for(const trigger of document.querySelectorAll('a[aria-haspopup=dialog]'))trigger.addEventListener('click',event=>{
  if(!dialog.showModal||event.metaKey||event.ctrlKey||event.shiftKey)return;
  event.preventDefault();
  dialog.showModal();
  if(!frame.src)frame.src=frame.dataset.src;
});
dialog.querySelector('button').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{
  const b=dialog.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
});
