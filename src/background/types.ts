export interface ArchivedTab {
  id: string;
  url: string;
  title: string;
  favicon: string;
  archivedAt: number;
  labels: string[];
}

export interface ArchiveStorage {
  archivedTabs: ArchivedTab[];
}
