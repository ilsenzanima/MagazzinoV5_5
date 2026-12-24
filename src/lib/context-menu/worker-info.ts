// «Corsi e visite mediche» e «Info annuali» di un operaio, apribili da qualsiasi elenco (tasto destro):
// la finestra la mostra WorkerInfoHost (montato una volta sola nel layout).
export const WORKER_INFO_EVENT = "opi:worker-info"

export interface WorkerInfoDetail { kind: "courses" | "stats"; workerId: string; name: string }

export function openWorkerInfo(detail: WorkerInfoDetail) {
  window.dispatchEvent(new CustomEvent<WorkerInfoDetail>(WORKER_INFO_EVENT, { detail }))
}
