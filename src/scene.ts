// Station footprints share a shallow cabinet projection. The two shipping
// cartons are driven by actual label rows, never by the number of attempts.
const repeat = (n: number, draw: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => draw(i)).join("");
function belt(x: number) {
  return `<g transform="translate(${x} 134)">
 <path d="M0 16 27 0H242L215 16Z" fill="#c4d5f5"/>
 <path d="M0 16h215v14H0z" fill="#7895d3"/>
 ${repeat(16, (i) => `<path d="M${i * 13 + 6} 15l22-13" stroke="#7793c2" stroke-width="2.3"/><circle cx="${i * 13 + 9}" cy="23" r="3" fill="#e6efff" stroke-width="1"/>`)}
 <path d="M45 30v16h10V30m100 0v16h10V30" fill="#8ea8dd"/>
 </g>`;
}
function parcel(x: number, y: number) {
  return `<g transform="translate(${x} ${y})">
 <path fill="#ffcd67" d="M0 0l21-12h38L38 0Z"/>
 <path fill="#f7a439" d="M0 0h38v34H0z"/>
 <path fill="#d97d24" d="M38 0l21-12v34L38 34Z"/>
 <path d="M15 10V0l21-12h9L24 0v10Z" fill="#ffecab" stroke-width="1"/>
 <path d="M6 26h11m-11-4h6" stroke-width="2"/>
 </g>`;
}
export function scene(
  count: number,
  durable: boolean,
  guard: boolean,
  failed: boolean,
  active: string,
) {
  return `<svg viewBox="0 0 1000 200" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="#193865" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">
 <defs><linearGradient id="db-gradient"><stop stop-color="#98bfff"/><stop offset=".38" stop-color="#5486ff"/><stop offset="1" stop-color="#2855c7"/></linearGradient></defs>
 <g stroke="none" fill="#bfd3f4" opacity=".68">
 <path d="M70 163 138 122H312L239 181H70Z"/>
 <path d="M406 162 478 121H626L549 183H406Z"/>
 <path d="M735 161 808 112H997L925 187H735Z"/>
 </g>
 ${belt(205)}${belt(550)}
 <g transform="translate(77 0)">
 <path fill="#f8fbff" d="M8 63h137v106H8z"/>
 <path fill="#92b5eb" d="M145 63l43-25v106l-43 25z"/>
 <path fill="#d8e7ff" d="M8 63l43-25h137l-43 25Z"/>
 <path fill="#bad5ff" d="M24 107h56v40H24zm71 0h34v62H95z"/>
 <path d="M52 107v40m-33 2h66m19-14v5M18 169h116"/>
 <path stroke="white" stroke-width="4" d="m34 130 13-14m-7 21 4-4m17 2 10-11m36 0 6-6"/>
 ${repeat(8, (i) => `<path fill="${i % 2 ? "#f6faff" : "#4576ef"}" d="M${8 + i * 17.1} 63h17.1l-9 23v4a8.55 8.55 0 0 1-17.1 0v-4Z"/>`)}
 <path d="M0 86h136m27 11 14-8v24l-14 8z" fill="#577dc0"/>
 <path fill="#fff" d="M42 28h67v31H42z"/>
 <path d="M62 36h5l5 13h14l4-9H69m6 14h.1m9 0h.1" stroke-width="3" stroke="#2852d9"/>
 </g>
 <g transform="translate(500 0)">
 <path fill="#86a2dc" d="M-87 146L-44 119H86v25l-44 27H-87Z"/>
 <path fill="#fff" d="M-87 146L-44 119H86l-44 27Z"/>
 <path d="M42 146v25m-113-13h36"/><circle fill="#69ebca" cx="24" cy="158" r="4"/>
 ${
   durable
     ? repeat(
         3,
         (i) => `<g transform="translate(-6 ${105 - i * 30})">
 <path d="M-56 0v23a56 17 0 0 0 112 0V0" fill="url(#db-gradient)"/>
 <ellipse rx="56" ry="17" fill="#cfdeff"/>
 <circle cx="-39" cy="22" r="3" fill="#fff" stroke-width="1"/>
 <path stroke="#d1e0ff" d="M25 26l14-3"/>
 </g>`,
       )
     : `<path d="M-52 57h94v61h-94z" fill="#fff"/><path d="M-52 57l47 34 47-34M-52 118l35-34m59 34L7 84" fill="#b6d1ff"/>`
 }
 </g>
 <g transform="translate(744 0)">
 <path d="M0 77 69 39 139 77v93H0Z" fill="#fff"/>
 <path d="M139 77l46-26v93l-46 26Z" fill="#a2bae9"/>
 ${repeat(4, (i) => `<path stroke="#708dc1" d="M${149 + i * 9} ${82 - i * 5}v67"/>`)}
 <path fill="#5482eb" d="M-7 75 69 31l77 44v10L69 42-7 85Z"/>
 <path fill="#8bb0ff" d="M69 31l46-25 77 43-46 26Z"/>
 <path fill="#3866ce" d="M146 75l46-26v10l-46 26Z"/>
 <path fill="#4767a1" d="M20 93h99v77H20z"/>
 <path fill="#dfeaff" d="M20 93h99v28H20z"/><path d="M20 102h99m-99 9h99"/>
 <path d="M49 68h39v15H49z" fill="#e3edff"/><path d="M55 75h27m-15-6v13m8-13v13"/>
 ${guard ? `<circle cx="144" cy="72" r="20" fill="#47dbaf"/><path d="m134 72 7 7 13-15" stroke-width="4"/>` : ""}
 </g>
 ${count > 0 ? parcel(807, 145) : ""}${count > 1 ? parcel(875, 145) : ""}
 ${failed ? `<g data-fault="${active}" transform="translate(${active === "shop" ? 228 : active === "warehouse" ? 768 : 546} 48)"><path d="M0 -22 24 20h-48Z" fill="#ff976c"/><path d="M0 -6V6m0 7v.1" stroke-width="4"/></g>` : ""}
 ${[323, 669].map((x, i) => `<g transform="translate(${x} 111)" stroke="${active === (i ? "warehouse" : "relay") ? "#2852d9" : "#7896ce"}" stroke-width="4"><path d="m-14-6 7 6-7 6m13-12 7 6-7 6m13-12 7 6-7 6"/></g>`).join("")}
 </svg>`;
}
