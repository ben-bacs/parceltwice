import "@fontsource-variable/manrope";
import "@fontsource-variable/jetbrains-mono";
import "./style.css";
import {
  createIcons,
  createElement,
  Route,
  Grid2x2,
  BookOpen,
  Link2,
  RotateCw,
  SkipBack,
  SkipForward,
  ListTree,
  Database,
  CodeXml,
  Download,
  X,
  Play,
  Pause,
} from "lucide";
import {
  strategies,
  faults,
  strategyKeys,
  faultKeys,
  selection,
  outcome,
  type Run,
  type Frame,
} from "./model.ts";
import { scene } from "./scene.ts";
const el = (id: string) => document.getElementById(id)!;
const strategy = el("strategy") as HTMLSelectElement;
const fault = el("fault") as HTMLSelectElement;
const slider = el("range") as HTMLInputElement;
const dialog = document.querySelector("dialog")!;
createIcons({
  icons: {
    Route,
    Grid2x2,
    BookOpen,
    Link2,
    RotateCw,
    SkipBack,
    SkipForward,
    ListTree,
    Database,
    CodeXml,
    Download,
    X,
  },
});
el("guide").onclick = () => dialog.showModal();
const init = selection(location.search);
for (const k of strategyKeys) strategy.add(new Option(strategies[k], k));
for (const k of faultKeys) fault.add(new Option(faults[k], k));
strategy.value = init.strategy;
fault.value = init.fault;
let runs: Run[] = [];
let current: Run;
let index = 0;
let timer: number | undefined;
let tab = "trace";
const count = (n: number, unit: string) =>
  n + " " + unit + (n === 1 ? "" : "s");
function caption(run: Run) {
  const last = run.frames.at(-1)!;
  switch (outcome(last)) {
    case "Duplicate":
      return [
        "One order. Two shipments.",
        "A lost acknowledgement made the relay send the same event twice.",
      ];
    case "Missing":
      return [
        "One order. No shipment.",
        "The order survived the failure. Without a pending event, the warehouse never recovers.",
      ];
    case "Rolled back":
      return [
        "No order. No shipment.",
        "The shop rolled back its transaction before any event could leave.",
      ];
    case "Delivered":
      return [
        "One order. One shipment.",
        run.fault === "ack"
          ? run.strategy === "direct"
            ? "The label exists, but the shop never received confirmation."
            : "The warehouse recognized the retry and skipped the second label."
          : last.attempts === 2
            ? "The first shipment rolled back. A retry created a single label."
            : run.fault === "lost"
              ? "The relay found the pending event after the shop stopped."
              : "The warehouse confirmed the first delivery attempt.",
      ];
  }
}
function choose(step = Infinity) {
  pause();
  current = runs.find(
    (r) => r.strategy === strategy.value && r.fault === fault.value,
  )!;
  const [title, summary] = caption(current);
  el("headline").textContent = title;
  el("summary").textContent = summary;
  slider.max = String(current.frames.length);
  seek(Math.min(step, current.frames.length - 1));
}
function seek(i: number) {
  index = i;
  const f = current.frames[i];
  slider.value = String(i + 1);
  slider.setAttribute("aria-valuetext", f.title);
  slider.style.setProperty(
    "--at",
    (100 * i) / Math.max(1, current.frames.length - 1) + "%",
  );
  el("counter").textContent = "Step " + (i + 1) + " / " + current.frames.length;
  (el("prev") as HTMLButtonElement).disabled = i === 0;
  (el("next") as HTMLButtonElement).disabled = i === current.frames.length - 1;
  const direct = current.strategy === "direct";
  el("scene").innerHTML = scene(
    f.rows.shipments.length,
    !direct,
    current.strategy === "inbox",
    f.tone === "fault",
    f.station,
  );
  el("orders").textContent = count(f.rows.orders.length, "order");
  el("middle").innerHTML =
    (direct ? "Direct send" : "Outbox relay") +
    "<small>" +
    count(f.attempts, "attempt") +
    "</small>";
  el("shipments").textContent = count(f.rows.shipments.length, "shipment");
  el("shipments").className = f.rows.shipments.length > 1 ? "duplicate" : "";
  el("share").querySelector("span")!.textContent = "Share replay";
  renderInspector(f);
}
function renderInspector(f: Frame) {
  const panel = el("inspector");
  const focused = panel.contains(document.activeElement);
  const detail = `<article class="${f.tone}"><small>Step ${index + 1} / ${current.frames.length}</small><h2>${f.title}</h2><p>${f.detail}</p><div class="facts"><span>${count(f.attempts, "attempt")}</span><span>${count(f.rows.shipments.length, "shipment")}</span></div></article>`;
  let body = "";
  if (tab === "trace") {
    body =
      '<div class="events">' +
      current.frames
        .map(
          (item, i) =>
            `<button data-step="${i}" class="${item.tone}" aria-current="${index === i ? "step" : "false"}"><span>${String(i + 1).padStart(2, "0")}</span>${item.title}<small>${["shop", "relay", "warehouse"].indexOf(item.station) === 0 ? "Shop" : item.station === "warehouse" ? "Warehouse" : current.strategy === "direct" ? "Sender" : "Relay"}</small></button>`,
        )
        .join("") +
      "</div>";
  } else if (tab === "db") {
    body =
      '<div class="tables">' +
      Object.entries(f.rows)
        .map(
          ([name, rows]) =>
            `<div><h3>${name} <small>${rows.length}</small></h3>${
              rows.length
                ? `<table><thead><tr>${Object.keys(rows[0])
                    .map((k) => "<th>" + k + "</th>")
                    .join("")}</tr></thead><tbody>${rows
                    .map(
                      (row: object) =>
                        "<tr>" +
                        Object.values(row)
                          .map((v) => "<td>" + v + "</td>")
                          .join("") +
                        "</tr>",
                    )
                    .join("")}</tbody></table>`
                : "No rows"
            }</div>`,
        )
        .join("") +
      "</div>";
  } else {
    body = '<pre tabindex="0"><code></code></pre>';
  }
  panel.innerHTML = body + detail;
  if (tab === "sql")
    panel.querySelector("code")!.textContent =
      f.sql || "-- No SQL executed during this step.";
  for (const button of panel.querySelectorAll<HTMLButtonElement>("button")) {
    button.onclick = () => {
      pause();
      seek(Number(button.dataset.step));
    };
  }
  if (focused)
    panel
      .querySelector<HTMLButtonElement>("[aria-current=step]")
      ?.focus({ preventScroll: true });
}
function player() {
  el("play").replaceChildren(createElement(timer === undefined ? Play : Pause));
  el("play").setAttribute("aria-label", timer === undefined ? "Play" : "Pause");
}
function pause() {
  window.clearInterval(timer);
  timer = undefined;
  player();
}
function play() {
  if (current.frames.length < 2) return;
  if (index === current.frames.length - 1) seek(0);
  timer = window.setInterval(() => {
    seek(index + 1);
    if (index === current.frames.length - 1) pause();
  }, 1900);
  player();
}
el("play").onclick = () => (timer === undefined ? play() : pause());
el("run").onclick = () => {
  pause();
  seek(0);
  play();
};
el("next").onclick = () => {
  pause();
  seek(index + 1);
};
el("prev").onclick = () => {
  pause();
  seek(index - 1);
};
slider.oninput = () => {
  pause();
  seek(Number(slider.value) - 1);
};
strategy.onchange = fault.onchange = () => choose();
for (const id of ["trace", "db", "sql"])
  el(id).onclick = () => {
    el(tab).setAttribute("aria-pressed", "false");
    tab = id;
    el(tab).setAttribute("aria-pressed", "true");
    renderInspector(current.frames[index]);
  };
el("share").onclick = async () => {
  pause();
  const url = new URL(location.href);
  url.hash = "";
  url.search = new URLSearchParams({
    strategy: current.strategy,
    fault: current.fault,
    step: String(index + 1),
  }).toString();
  try {
    await navigator.clipboard.writeText(url.href);
    el("share").querySelector("span")!.textContent = "Link copied";
  } catch {
    window.prompt("Copy the replay link", url.href);
  }
};
el("export").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(
      [JSON.stringify({ format: 1, step: index + 1, ...current }, null, 2)],
      { type: "application/json" },
    ),
  );
  link.download =
    "parceltwice-" + current.strategy + "-" + current.fault + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
function view(matrix: boolean) {
  if (!runs.length) return;
  pause();
  el("lab").hidden = matrix;
  el("results").hidden = !matrix;
  el("matrix").setAttribute("aria-pressed", String(matrix));
  el("sim").setAttribute("aria-pressed", String(!matrix));
}
el("sim").onclick = () => view(false);
el("matrix").onclick = () => view(true);
function grid() {
  el("grid").innerHTML =
    "<table><thead><tr><th>Failure point</th>" +
    strategyKeys.map((k) => "<th>" + strategies[k] + "</th>").join("") +
    "</tr></thead><tbody>" +
    faultKeys
      .map(
        (k) =>
          "<tr><th>" +
          faults[k] +
          "</th>" +
          strategyKeys
            .map((s) => {
              const r = runs.find((r) => r.strategy === s && r.fault === k)!;
              const f = r.frames.at(-1)!;
              const status =
                r.strategy === "direct" && r.fault === "ack"
                  ? "Unconfirmed"
                  : outcome(f);
              return `<td><button data-id="${runs.indexOf(r)}" data-status="${status}">${status}<small>${count(f.rows.shipments.length, "shipment")}</small></button></td>`;
            })
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table>";
  for (const b of el("grid").querySelectorAll("button"))
    b.onclick = () => {
      const r = runs[Number(b.dataset.id)];
      strategy.value = r.strategy;
      fault.value = r.fault;
      view(false);
      choose();
      strategy.focus();
    };
}
function failure() {
  el("loading").hidden = false;
  el("loading").innerHTML =
    'PostgreSQL could not start. Check your connection and browser support for WebAssembly. <button class="outline">Reload</button>';
  el("loading").querySelector("button")!.onclick = () => location.reload();
}
el("startup").innerHTML = scene(0, true, false, false, "shop");
const worker = new Worker(new URL("./worker.ts", import.meta.url), {
  type: "module",
});
worker.onerror = failure;
worker.onmessage = ({ data }) => {
  if (data.failed) return failure();
  if (data.completed) {
    el("progress").textContent =
      "Executed " + data.completed + " of " + data.total + " experiments.";
    return;
  }
  runs = data.runs;
  el("version").textContent = data.version.split(" ")[0];
  grid();
  choose(init.step);
  el("loading").hidden = true;
  view(false);
  worker.terminate();
};
