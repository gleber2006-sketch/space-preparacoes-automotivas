'use strict';
const $=s=>document.querySelector(s);
const menu=$('#menuButton');
menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');$('nav').classList.toggle('open',open)});
document.querySelectorAll('nav a').forEach(a=>a.addEventListener('click',()=>{menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Abrir menu');$('nav').classList.remove('open')}));
const dialog=$('#contactDialog');let opener;
function openContact(button,service){opener=button;if(service)$('#serviceSelect').value=service;dialog.showModal()}
document.querySelectorAll('[data-contact]').forEach(b=>b.addEventListener('click',()=>openContact(b)));
document.querySelectorAll('[data-service]').forEach(b=>b.addEventListener('click',()=>openContact(b,b.dataset.service)));
$('.close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
dialog.addEventListener('close',()=>opener?.focus());
$('#contactForm').addEventListener('submit',e=>{e.preventDefault();const text='Olá, Space Preparações Automotivas!\nMeu carro: '+$('#car').value.trim()+'\nTenho interesse em: '+$('#serviceSelect').value+($('#message').value.trim()?'\n'+$('#message').value.trim():'');const number=window.SPACE_WHATSAPP_NUMBER||'';window.open('https://wa.me/'+number+'?text='+encodeURIComponent(text),'_blank','noopener,noreferrer')});
