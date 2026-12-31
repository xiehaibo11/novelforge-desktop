// 依赖独立窗口的几项宿主功能，每项一个文件。
import type { CoreHosts } from '../../../main/core';
import { tauriCreatorPortal } from './hosts/creatorPortal';
import { openTauriFanqiePage } from './hosts/fanqiePage';
import { tauriHtmlToPng } from './hosts/htmlToPng';
import { tauriReaderView } from './hosts/readerView';

export function createTauriHosts(): CoreHosts {
  return {
    readerView: tauriReaderView,
    creatorPortal: tauriCreatorPortal,
    openFanqiePage: openTauriFanqiePage,
    htmlToPng: tauriHtmlToPng,
  };
}
