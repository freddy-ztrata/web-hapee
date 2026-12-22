/* Modelo de costos y pricing · Costanera Norte (INTERNO Hapee) · 21-12-2026 · ronda 2: uso = costo × 1,30
   Todo en USD salvo que diga CLP. Cada supuesto está marcado y es editable en la página. */
var MODELO = (function () {
  var S = {
    margen: 0.30,            // margen SOBRE EL COSTO real para todo lo variable (instrucción 21-12-2026)
    tc: 1010,                // CLP por USD · dólar observado 17-12-2026: 1.009,79 (SII)
    // Meta WhatsApp Chile (CLP por mensaje entregado, desde 01-10-2026; revendedores useinvent/zernio)
    metaUtilClp: 17.6584,    // utility = authentication = service
    metaMktClp: 78.4917,
    // Claude Haiku 5.5 (modelo por defecto de los agentes en hapee-app: llm_catalog.MODELO_DEFAULT)
    haikuIn: 0.10, haikuOut: 0.50,       // USD por millón de tokens (prompts <= 100k)
    // Telefonía Twilio Chile (twilio.com/en-us/voice/pricing/cl, dic-2026; = TARIFAS de hapee-app)
    twIn: 0.0107, twOutMovil: 0.0746, twOutFijo: 0.0475, twStream: 0.0044, twNumero: 7.00,
    // ElevenLabs (elevenlabs.io/pricing/api, dic-2026): Flash v2.5 TTS y Scribe v2 Realtime STT
    ttsPor1k: 0.04, sttHora: 0.22,
    // ---- supuestos operativos (ESTIMACIÓN, editables) ----
    waMsgsAgente: 6,         // mensajes que envía el agente por conversación (service)
    waLlamadasLLM: 9,        // llamadas al modelo por conversación (turnos + herramientas)
    tokIn: 12000, tokOut: 350, // tokens por llamada al modelo (prompt + base + historial + resultado API)
    waAudioPct: 0.30, waAudioSeg: 20,
    infraConv: 0.005,        // infraestructura y observabilidad por conversación (estimación)
    vozCharsMin: 380,        // caracteres hablados por el agente por minuto (~45 % del tiempo)
    vozLlmMin: 5, vozTokIn: 8000, vozTokOut: 60, infraMin: 0.003,
    cobRespuestaPct: 0.25,   // % de recordatorios que el usuario responde (abre conversación)
    cobMinContacto: 1.8,     // minutos por llamada de cobranza contestada
    // Benchmarks Chile (dato + estimación)
    sueldo: 603874,          // CLP · Indeed «agente telefónico» promedio, 10-12-2026
    imm: 553553,             // ingreso mínimo desde 01-05-2026
    cargas: 0.068,           // AFC 2,4 % + Ley 16.744 0,9 % + reforma 3,5 % (desde ago-2026)
    horasSem: 42,            // Ley 21.561: 42 h desde 26-04-2026
    ocupacion: 0.65,         // % del tiempo pagado en atención efectiva (ESTIMACIÓN)
    indirectos: 0.35,        // puesto, supervisión, software, ausentismo, rotación (ESTIMACIÓN)
    ahtVoz: 5,               // min por llamada humana incl. post-llamada (ESTIMACIÓN)
    minHumWa: 3,             // min de ejecutivo por conversación de WhatsApp (ESTIMACIÓN, con 2 chats en paralelo)
    outLatamHora: [8, 18],   // USD/h outsourcing nearshore LatAm (eesel.ai, telnyx 2026)
    botmakerConv: 0.05,      // USD por conversación (Botmaker Standard 149/3.000; extra 0,05–0,07)
    vapiMin: 0.105           // USD/min voicebot todo incluido (Retell ejemplo 0,105; Vapi 0,08–0,13)
  };
  function costos(s) {
    var util = s.metaUtilClp / s.tc;
    var llm = function (tin, tout) { return tin / 1e6 * s.haikuIn + tout / 1e6 * s.haikuOut; };
    var waSinMeta = s.waLlamadasLLM * llm(s.tokIn, s.tokOut) + s.waAudioPct * s.waAudioSeg / 3600 * s.sttHora + s.infraConv;
    var waMeta = s.waMsgsAgente * util;
    var vozBase = s.twStream + s.sttHora / 60 + s.vozCharsMin / 1000 * s.ttsPor1k + s.vozLlmMin * llm(s.vozTokIn, s.vozTokOut) + s.infraMin;
    var vozIn = vozBase + s.twIn, vozOut = vozBase + s.twOutMovil;
    var cobWaSinMeta = s.cobRespuestaPct * waSinMeta, cobWaMeta = util + s.cobRespuestaPct * waMeta;
    var cobLlamada = s.cobMinContacto * vozOut;
    var grat = Math.min(s.sueldo * 0.25, 4.75 * s.imm / 12);
    var empresaClp = (s.sueldo + grat) * (1 + s.cargas);
    var minProd = s.horasSem * 52 / 12 * 60 * s.ocupacion;
    var humMin = empresaClp / s.tc / minProd, humMinFull = humMin * (1 + s.indirectos);
    return {
      metaUtil: util, metaMkt: s.metaMktClp / s.tc,
      llmLlamada: llm(s.tokIn, s.tokOut), waSinMeta: waSinMeta, waMeta: waMeta, waTotal: waSinMeta + waMeta,
      vozIn: vozIn, vozOut: vozOut, cobWaSinMeta: cobWaSinMeta, cobWaMeta: cobWaMeta, cobLlamada: cobLlamada,
      grat: grat, empresaClp: empresaClp, empresaUsd: empresaClp / s.tc, minProd: minProd,
      humMin: humMin, humMinFull: humMinFull,
      humLlamada: [humMin * s.ahtVoz, humMinFull * s.ahtVoz], humWa: [humMin * s.minHumWa, humMinFull * s.minHumWa],
      outMin: [s.outLatamHora[0] / 60 / s.ocupacion, s.outLatamHora[1] / 60 / s.ocupacion]
    };
  }
  // Precios (ronda 2, 21-12-2026, instrucción de Sebastián): todo lo variable = costo real × (1 + margen),
  // margen 30 % SOBRE EL COSTO (markup). Plataforma US$ 1.490/mes por autopista y implementación US$ 5.000 fijos.
  // Meta se traspasa a costo (fuera del margen). El piso = TODO a costo + 30 % (también plataforma e implementación).
  var FIJO = { mensual: 400, implHoras: 120, hora: 30 }; // ESTIMACIÓN a validar con Freddy: soporte y mejora + infraestructura; horas de implementación
  function precios(s) {
    var c = costos(s), k = 1 + s.margen;
    var uso = { wa: c.waSinMeta * k, vozIn: c.vozIn * k, vozOut: c.vozOut * k, cobWa: c.cobWaSinMeta * k,
                porAtencion: (c.waSinMeta * .6 + c.vozIn * 2.5 * .4) * k };
    var o = { impl: 5000, mensual: 1490 }, pi = { impl: FIJO.implHoras * FIJO.hora * k, mensual: (FIJO.mensual + s.twNumero * 2) * k };
    for (var x in uso) { o[x] = uso[x]; pi[x] = uso[x]; }
    return { objetivo: o, piso: pi };
  }
  var P = precios(S);
  var ESC = {
    bajo:  { wa: 5000,  vozIn: 3000,  cobWa: 5000,  cobLlam: 500,  vozMinCall: 2.5 },
    medio: { wa: 20000, vozIn: 15000, cobWa: 20000, cobLlam: 2000, vozMinCall: 2.5 },
    alto:  { wa: 60000, vozIn: 50000, cobWa: 60000, cobLlam: 6000, vozMinCall: 2.5 }
  };
  function escenario(s, p, e, modelo) {
    var c = costos(s);
    var costo = FIJO.mensual + s.twNumero * 2 + e.wa * c.waSinMeta + e.vozIn * c.vozIn + e.cobWa * c.cobWaSinMeta + e.cobLlam * c.cobLlamada;
    var meta = e.wa * c.waMeta + e.cobWa * c.cobWaMeta;
    var atenciones = e.wa + e.vozIn / e.vozMinCall;
    var cobranza = e.cobWa * p.cobWa + e.cobLlam * s.cobMinContacto * p.vozOut;
    var uso = modelo === 'A' ? e.wa * p.wa + e.vozIn * p.vozIn + cobranza : atenciones * p.porAtencion + cobranza;
    var ingreso = p.mensual + uso;
    var humano = [e.wa * c.humWa[0] + (e.vozIn / e.vozMinCall) * c.humLlamada[0] + e.cobLlam * c.humLlamada[0],
                  e.wa * c.humWa[1] + (e.vozIn / e.vozMinCall) * c.humLlamada[1] + e.cobLlam * c.humLlamada[1]];
    var barato = e.wa * s.botmakerConv + (e.vozIn + e.cobLlam * s.cobMinContacto) * s.vapiMin + 149;
    return { ingreso: ingreso, uso: uso, costo: costo, margen: (ingreso - costo) / ingreso, markup: (ingreso - costo) / costo, meta: meta, atenciones: atenciones,
             humano: humano, barato: barato, porAtencion: ingreso / (atenciones + e.cobLlam), clienteTotal: ingreso + meta };
  }
  return { S: S, P: P, FIJO: FIJO, ESC: ESC, costos: costos, precios: precios, escenario: escenario };
})();
if (typeof module !== 'undefined') module.exports = MODELO;
