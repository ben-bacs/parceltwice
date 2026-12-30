export const strategies = {
  direct: "Direct send",
  outbox: "Transactional outbox",
  inbox: "Outbox + idempotent consumer",
} as const;
export const faults = {
  clean: "No failure",
  rollback: "Before order commit",
  lost: "After order commit",
  interrupted: "Before shipment commit",
  ack: "After shipment, before ACK",
} as const;
export type Strategy = keyof typeof strategies;
export type Fault = keyof typeof faults;
export const strategyKeys = Object.keys(strategies) as Strategy[];
export const faultKeys = Object.keys(faults) as Fault[];
export type Snapshot = {
  orders: { order_id: number }[];
  outbox: { event_id: string; order_id: number; sent: boolean }[];
  receipts: { event_id: string }[];
  shipments: { label_id: number; order_id: number; event_id: string }[];
};
export type Frame = {
  title: string;
  detail: string;
  station: "shop" | "relay" | "warehouse";
  tone: "normal" | "fault" | "recovery";
  sql: string;
  attempts: number;
  rows: Snapshot;
};
export type Run = { strategy: Strategy; fault: Fault; frames: Frame[] };
export function outcome(frame: Frame) {
  const { orders, shipments } = frame.rows;
  if (shipments.length > orders.length) return "Duplicate";
  if (!orders.length) return "Rolled back";
  return shipments.length ? "Delivered" : "Missing";
}
export function selection(search: string) {
  const p = new URLSearchParams(search);
  const strategy =
    strategyKeys.find((k) => k === p.get("strategy")) ?? "outbox";
  const fault = faultKeys.find((k) => k === p.get("fault")) ?? "ack";
  const step = Number(p.get("step"));
  return {
    strategy,
    fault,
    step: Number.isSafeInteger(step) && step > 0 ? step - 1 : Infinity,
  };
}
