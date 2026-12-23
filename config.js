/* Configuração – App da Obra 1312.
   portal_url: endereço /exec do Apps Script do PORTAL (login e permissões). Não é senha.
   nuvens: endereço /exec da nuvem de cada módulo. Vazio = o módulo avisa "falta ligar a nuvem".
   google_client_id: "ID do cliente" OAuth (Aplicativo da Web) deste app. Não é senha. Vazio = sem botão do Google.
   NUNCA coloque aqui senha, token, chave ou "client secret". */
'use strict';
const CONFIG = Object.freeze({
  portal_url: 'https://script.google.com/macros/s/AKfycbyUfWgvc7bFnDqCdKYs22d9x4t4f7sXAzeVRZiNRNpC9FvplZA4q50q8h-NLq-zNG2B/exec',
  nuvens: Object.freeze({
    EFETIVO_GERAL: 'https://script.google.com/macros/s/AKfycbzSf9-8OLqoRcjsJTY_2SL00VRv--Vh7-ACHU9pHOsRs9nTwObWVZB7eOwbvAsCv8K1/exec',
    EFETIVO_TERC: 'https://script.google.com/macros/s/AKfycbwheR5QbT4T31Jgq5vaOYvYW4gktvcnXURMjS62-2J3Hp4nLjrGB0VtmoEyhivWJ7yr/exec',
    CHAMADA: 'https://script.google.com/macros/s/AKfycbyzSqPgk1iMTIpPc82jMQ4mC6HXLE0WqZTivAO0tu1ekD4uVX_oiorUiWRGrZXC3CjHVw/exec',
    EQUIPAMENTOS: 'https://script.google.com/macros/s/AKfycbxMf7Xl1SmXrUl-Cu-HrpHeyX1AV1f8Vo-SMmbhzJR5pS7Qs7kURNtr2r3IMRA46pgr/exec',      // também Abastecimento e Frota
    PLUVIOMETRIA: 'https://script.google.com/macros/s/AKfycbyKE3dbVbbMnhPhGXEE9Rpo8gDeYzU45wYP4Nzw7hey-InHQ5rfqg9bQlr4ZiYWkGsc/exec',
  }),
  google_client_id: '1063837539324-gmgolcggu5kg8l30en1ldo4gm541mf3e.apps.googleusercontent.com',
  contato_admin: 'Planejamento e Custos – Obra 1312',
});
