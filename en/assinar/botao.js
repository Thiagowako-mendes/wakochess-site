// Página inicial em inglês: com a cobrança em dólar ligada em jogar/online/config.js, o botão Subscribe abre a assinatura.
addEventListener('DOMContentLoaded',()=>{
  const b=document.getElementById('assinar'),c=window.WAKO_ONLINE||{};if(!b||!c.assinar||!c.dolar)return;
  b.replaceWith(Object.assign(document.createElement('a'),{className:'btn',id:'assinar',href:'assinar/index.html',textContent:'Subscribe'}));
  for(const p of document.querySelectorAll('#apoio p'))p.textContent=p.textContent.replace('consider subscribing once it opens','consider subscribing');
});
