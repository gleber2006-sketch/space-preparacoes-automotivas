'use strict';
const $=s=>document.querySelector(s);
const menu=$('#menuButton');
const menuContact=document.createElement('button');
menuContact.type='button';menuContact.className='mobile-contact-link';menuContact.textContent='Vamos conversar';
$('nav').append(menuContact);
menuContact.addEventListener('click',()=>openContact(menu));
function setMenu(open){menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');$('nav').classList.toggle('open',open)}
menu.addEventListener('click',()=>setMenu(menu.getAttribute('aria-expanded')!=='true'));
document.querySelectorAll('nav a').forEach(a=>a.addEventListener('click',()=>setMenu(false)));
document.addEventListener('click',e=>{if(!$('#header').contains(e.target))setMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape' && menu.getAttribute('aria-expanded')==='true'){setMenu(false);menu.focus()}});
matchMedia('(max-width:760px), (max-width:950px) and (max-height:500px) and (orientation:landscape), (min-width:761px) and (max-width:1024px) and (orientation:portrait)').addEventListener('change',()=>setMenu(false));
const dialog=$('#contactDialog');let opener;
function openContact(button,service){setMenu(false);opener=button;if(service)$('#serviceSelect').value=service;dialog.showModal()}
document.querySelectorAll('[data-contact]').forEach(b=>b.addEventListener('click',()=>openContact(b)));
document.querySelectorAll('[data-service]').forEach(b=>b.addEventListener('click',()=>openContact(b,b.dataset.service)));
$('.close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
dialog.addEventListener('close',()=>opener?.focus());
$('#contactForm').addEventListener('submit',e=>{e.preventDefault();const text='Olá, Space Preparações Automotivas!\nMeu carro: '+$('#car').value.trim()+'\nTenho interesse em: '+$('#serviceSelect').value+($('#message').value.trim()?'\n'+$('#message').value.trim():'');const number=window.SPACE_WHATSAPP_NUMBER||'';window.open('https://wa.me/'+number+'?text='+encodeURIComponent(text),'_blank','noopener,noreferrer')});
