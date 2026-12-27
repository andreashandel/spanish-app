// Text for the "Rules" tab, one entry per verb type (same keys as in js/verbs.js).
//
// Small markup, turned into HTML by js/app.js:
//   {tener}   a verb from the list, clickable (opens it in "All verbs")
//   *tengo*   a Spanish form; its irregular letters are coloured automatically
//   [o]       a regular ending, coloured differently (used in the "regular" section)
//
// tools/check-rules.mjs checks that every form here matches js/verbs.js and that
// every verb of a type is mentioned in its section.
(() => {
  "use strict";

  const WHO = ["yo", "tú", "él / ella / usted", "nosotros", "ellos / ellas / ustedes"];

  // one table, one column per verb; forms are in the order of WHO
  function forms(title, columns) {
    const heads = Object.keys(columns);
    return `<div class="rule-table"><table>
      ${title ? `<caption>${title}</caption>` : ""}
      <thead><tr><th></th>${heads.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead>
      <tbody>${WHO.map((who, i) => `<tr><th scope="row">${who}</th>${
        heads.map((h) => `<td>*${columns[h].split(" ")[i]}*</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>`;
  }

  // rows of [pattern, explanation, verbs]
  function patterns(rows) {
    return `<dl class="patterns">${rows.map(([name, text, verbs]) =>
      `<div><dt>${name}</dt><dd>${text}${verbs ? `<div class="rule-verbs">${verbs}</div>` : ""}</dd></div>`).join("")}</dl>`;
  }

  window.RULES = {
    regular: `
      <p>Drop the -ar, -er or -ir and add the ending. For the future, keep the whole infinitive.</p>
      <div class="rule-grid">
        ${forms("Present", {
          "-ar": "habl[o] habl[as] habl[a] habl[amos] habl[an]",
          "-er": "com[o] com[es] com[e] com[emos] com[en]",
          "-ir": "viv[o] viv[es] viv[e] viv[imos] viv[en]",
        })}
        ${forms("Preterite", {
          "-ar": "habl[é] habl[aste] habl[ó] habl[amos] habl[aron]",
          "-er": "com[í] com[iste] com[ió] com[imos] com[ieron]",
          "-ir": "viv[í] viv[iste] viv[ió] viv[imos] viv[ieron]",
        })}
        ${forms("Future", {
          "-ar": "hablar[é] hablar[ás] hablar[á] hablar[emos] hablar[án]",
          "-er": "comer[é] comer[ás] comer[á] comer[emos] comer[án]",
          "-ir": "vivir[é] vivir[ás] vivir[á] vivir[emos] vivir[án]",
        })}
        <div>
          <h4>Worth remembering</h4>
          <ul>
            <li><b>Present:</b> -er and -ir verbs differ only in the nosotros form (*comemos*, *vivimos*).</li>
            <li><b>Preterite:</b> -er and -ir verbs share the same endings.</li>
            <li><b>Future:</b> all verbs share the same endings.</li>
            <li>For -ar and -ir verbs, nosotros is the same in the present and the preterite: *hablamos* is both “we speak” and “we spoke”.</li>
            <li>Accents matter: *hablo* is “I speak”, *habló* is “he/she spoke”. In the future, every form except nosotros has one.</li>
            <li>Usted uses the él/ella form, and ustedes uses the ellos/ellas form.</li>
          </ul>
        </div>
      </div>`,

    stem: `
      <p>In the <b>present</b>, the last vowel of the stem changes in every form <b>except nosotros</b>. The endings stay regular.</p>
      ${forms("Present", {
        "pensar": "pienso piensas piensa pensamos piensan",
        "volver": "vuelvo vuelves vuelve volvemos vuelven",
        "pedir": "pido pides pide pedimos piden",
      })}
      ${patterns([
        ["e → ie", "*pensar* → *pienso*", "{pensar} {empezar} {comenzar} {perder} {entender} {querer} {sentir} {convertir} {tener} {mantener} {venir}"],
        ["o → ue", "*volver* → *vuelvo*", "{poder} {encontrar} {volver} {contar} {recordar} {dormir} {morir}"],
        ["e → i", "*pedir* → *pido* (only -ir verbs)", "{pedir} {servir} {seguir} {conseguir} {decir}"],
        ["u → ue", "*jugar* → *juego* (the only one)", "{jugar}"],
      ])}
      <ul>
        <li><b>Preterite, -ar and -er verbs:</b> no stem change (*pensé*, *volvió*).</li>
        <li><b>Preterite, -ir verbs:</b> a smaller change, only in the él and ellos forms. e becomes i (*sintió*, *sintieron*; *pidió*, *pidieron*) and o becomes u (*durmió*, *durmieron*; *murió*, *murieron*).</li>
        <li><b>Future:</b> no stem change (*pensaré*, *volveré*, *pediré*).</li>
        <li>*tener*, *mantener*, *venir* and *decir* also have their own yo form (*tengo*, *mantengo*, *vengo*, *digo*). Those four, plus *querer* and *poder*, are irregular in the preterite and future too.</li>
      </ul>`,

    spelling: `
      <p>These verbs sound the way you'd expect. A letter changes so that the spelling still matches the sound.</p>
      ${patterns([
        ["-car: c → qu", "Preterite, yo only: *busqué*, then *buscaste*, *buscó*…", "{buscar} {sacar} {explicar} {tocar}"],
        ["-gar: g → gu", "Preterite, yo only: *llegué*, then *llegaste*, *llegó*…", "{llegar} {pagar} {jugar}"],
        ["-zar: z → c", "Preterite, yo only: *empecé*, then *empezaste*, *empezó*…", "{empezar} {comenzar} {alcanzar}"],
        ["vowel before the ending: i → y", "Preterite, él and ellos: *leyó*, *leyeron*. The other forms take an accent on the í: *leí*, *leíste*, *leímos*.", "{leer} {creer} {caer} {oír}"],
        ["-gir: g → j", "Present, yo only: *dirijo*, then *diriges*, *dirige*…", "{dirigir}"],
        ["-guir: gu → g", "Present, yo only: *sigo*, then *sigues*, *sigue*…", "{seguir} {conseguir}"],
      ])}
      <ul>
        <li>*oír* also has a y in the present (*oyes*, *oye*, *oyen*), and loses its accent in the future (*oiré*, *oirás*…).</li>
      </ul>`,

    yo: `
      <p>In the <b>present</b>, the <b>yo</b> form is irregular. The other forms use the regular endings.</p>
      ${forms("Present", {
        "conocer": "conozco conoces conoce conocemos conocen",
        "hacer": "hago haces hace hacemos hacen",
        "salir": "salgo sales sale salimos salen",
      })}
      ${patterns([
        ["-zco", "Verbs ending in a vowel + -cer, or in -ducir: *conozco*, *conduzco*. *hacer* is an exception.", "{conocer} {reconocer} {parecer} {aparecer} {nacer} {ofrecer} {producir} {conducir}"],
        ["-go", "*hago*, *pongo*, *supongo*, *salgo*, *tengo*, *mantengo*, *vengo*, *digo*", "{hacer} {poner} {suponer} {salir} {tener} {mantener} {venir} {decir}"],
        ["-igo", "*caigo*, *traigo*, *oigo*", "{caer} {traer} {oír}"],
        ["Short ones", "*doy*, *veo*, *sé* (with an accent)", "{dar} {ver} {saber}"],
      ])}
      <ul>
        <li>*tener*, *mantener*, *venir* and *decir* also change their stem in the tú, él and ellos forms: *tienes*, *vienes*, *dices*.</li>
      </ul>`,

    preterite: `
      <p>Most of these have a <b>new stem</b> and share one set of endings, whether they end in -ar, -er or -ir: <b>-e, -iste, -o, -imos, -ieron</b>. None of the forms has an accent.</p>
      ${forms("Preterite", {
        "tener": "tuve tuviste tuvo tuvimos tuvieron",
        "venir": "vine viniste vino vinimos vinieron",
        "decir": "dije dijiste dijo dijimos dijeron",
      })}
      ${patterns([
        ["Stem with u", "*tuve*, *mantuve*, *estuve*, *hube*, *pude*, *puse*, *supuse*, *supe*", "{tener} {mantener} {estar} {haber} {poder} {poner} {suponer} {saber}"],
        ["Stem with i", "*hice*, *quise*, *vine*. Note the z in *hizo*.", "{hacer} {querer} {venir}"],
        ["Stem with j", "*dije*, *traje*, *produje*, *conduje*. The ellos ending is -eron, without the i: *dijeron*.", "{decir} {traer} {producir} {conducir}"],
        ["ser and ir", "Exactly the same forms: *fui*, *fuiste*, *fue*, *fuimos*, *fueron*. The context tells you which one it is.", "{ser} {ir}"],
        ["dar and ver", "The regular -er endings without accents: *di*, *diste*, *dio*, *dimos*, *dieron*; *vi*, *viste*, *vio*, *vimos*, *vieron*.", "{dar} {ver}"],
      ])}`,

    future: `
      <p>The endings are the regular ones (<b>-é, -ás, -á, -emos, -án</b>). Only the <b>stem</b> changes, and it is the same in all forms.</p>
      ${forms("Future", {
        "poder": "podré podrás podrá podremos podrán",
        "tener": "tendré tendrás tendrá tendremos tendrán",
        "hacer": "haré harás hará haremos harán",
      })}
      ${patterns([
        ["The e drops out", "*podré*, *sabré*, *habré*, *querré*", "{poder} {saber} {haber} {querer}"],
        ["e or i → d", "*tendré*, *mantendré*, *pondré*, *supondré*, *vendré*, *saldré*", "{tener} {mantener} {poner} {suponer} {venir} {salir}"],
        ["Shortened", "*haré*, *diré*", "{hacer} {decir}"],
      ])}`,

    unique: `
      <p>The present of these four follows no pattern, so it has to be learned by heart.</p>
      ${forms("Present", {
        "ser": "soy eres es somos son",
        "estar": "estoy estás está estamos están",
        "ir": "voy vas va vamos van",
        "haber": "he has ha hemos han",
      })}
      <ul>
        <li><b>Preterite:</b> {ser} and {ir} share *fui*, *fuiste*, *fue*…; {estar} has *estuve* and {haber} has *hube* (see Irregular preterite).</li>
        <li><b>Future:</b> regular for *ser*, *estar* and *ir* (*seré*, *estaré*, *iré*); *haber* has *habré*.</li>
        <li><b>ser or estar?</b> Both mean “to be”. Use *ser* for identity, traits and time, and *estar* for location and condition.</li>
        <li>*haber* is mostly a helper verb: *he* hablado, “I have spoken”. For “there is / there are” the present is the special form <i lang="es">hay</i>.</li>
      </ul>`,
  };
})();
