/**
 * 进程内活动阶段注册表。
 * loadMeta 据此区分「正在跑」与「server 重启后的孤儿 running」：
 * 注册表是内存态，重启即空，所以磁盘上 running 但不在注册表中 = 孤儿。
 */
const active = new Set<string>();

const key = (projectId: string, stage: string) => `${projectId}:${stage}`;

export function markStageActive(projectId: string, stage: string): void {
  active.add(key(projectId, stage));
}

export function markStageInactive(projectId: string, stage: string): void {
  active.delete(key(projectId, stage));
}

export function isStageActive(projectId: string, stage: string): boolean {
  return active.has(key(projectId, stage));
}
