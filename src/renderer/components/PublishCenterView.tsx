import { useState } from 'react';
import type { ReactElement } from 'react';
import { ChapterQueueCard } from './publishCenter/ChapterQueueCard';
import { ConnectorActionBar } from './publishCenter/ConnectorActionBar';
import { ConnectorFormFields } from './publishCenter/ConnectorFormFields';
import { ConnectorSelector } from './publishCenter/ConnectorSelector';
import { ConnectorTestResult } from './publishCenter/ConnectorTestResult';
import { EcosystemAside } from './publishCenter/EcosystemAside';
import { PortalHostSection } from './publishCenter/PortalHostSection';
import { PortalPlatformPanel } from './publishCenter/PortalPlatformPanel';
import { PortalQueueAside } from './publishCenter/PortalQueueAside';
import { PublishHeader } from './publishCenter/PublishHeader';
import { PublishKpiStrip } from './publishCenter/PublishKpiStrip';
import { PublishReceiptLog } from './publishCenter/PublishReceiptLog';
import { QualityGateOptions } from './publishCenter/QualityGateOptions';
import { ScheduleGateBar } from './publishCenter/ScheduleGateBar';
import type { PublishCenterViewProps } from './publishCenter/types';
import { usePublishCenter } from './publishCenter/usePublishCenter';

export type { PublishCenterViewProps, PublishSubTab } from './publishCenter/types';

export function PublishCenterView(props: PublishCenterViewProps): ReactElement {
  const { project, chapters, onJumpToWriter, onSendChapterToDeAi } = props;
  const model = usePublishCenter(props);
  const [portalWide, setPortalWide] = useState<boolean>(false);
  const reloadCreatorPortal = (): Promise<unknown> => props.api.reloadCreatorPortal();

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-5">
      {/* Header */}
      <PublishHeader
        project={project}
        chapters={chapters}
        stats={model.stats}
        loggedInPlatformCount={model.loggedInPlatformCount}
        subTab={model.subTab}
        setSubTab={model.setSubTab}
      />

      {/* Summary KPI Strip */}
      {/* 官方后台页要尽量大，这一页不放统计卡 */}
      {model.subTab !== 'portal' && (
        <PublishKpiStrip stats={model.stats} chapters={chapters} pubConfig={model.pubConfig} />
      )}

      {/* ================= TAB 1: SCHEDULE & BATCH API PUBLISH ================= */}
      {model.subTab === 'schedule' && (
        <div className="space-y-5">
          {/* Auto-Scheduler + Quality Gate Bar */}
          <ScheduleGateBar
            chaptersPerDay={model.chaptersPerDay}
            setChaptersPerDay={model.setChaptersPerDay}
            scheduleStartDate={model.scheduleStartDate}
            setScheduleStartDate={model.setScheduleStartDate}
            slotTime1={model.slotTime1}
            setSlotTime1={model.setSlotTime1}
            slotTime2={model.slotTime2}
            setSlotTime2={model.setSlotTime2}
            defaultVolumeName={model.defaultVolumeName}
            setDefaultVolumeName={model.setDefaultVolumeName}
            savingSchedule={model.savingSchedule}
            checkingQuality={model.checkingQuality}
            handleAutoSchedule={model.handleAutoSchedule}
            handleRunQualityCheck={model.handleRunQualityCheck}
            setSubTab={model.setSubTab}
          />

          {/* Chapter Serialization Queue */}
          <ChapterQueueCard
            polish={props.polish}
            chapters={chapters}
            selectedIds={model.selectedIds}
            qualityResults={model.qualityResults}
            pubConfig={model.pubConfig}
            setPubConfig={model.setPubConfig}
            exportingBundle={model.exportingBundle}
            handleExportBundle={model.handleExportBundle}
            handleToggleSelect={model.handleToggleSelect}
            handleToggleSelectAll={model.handleToggleSelectAll}
            onJumpToWriter={onJumpToWriter}
            onSendChapterToDeAi={onSendChapterToDeAi}
            setPortalChapterId={model.setPortalChapterId}
            setSubTab={model.setSubTab}
            bypassGate={model.bypassGate}
            setBypassGate={model.setBypassGate}
            connectorConfigured={model.connectorConfigured}
            handleApiBatchPublish={model.handleApiBatchPublish}
            publishMode={model.publishMode}
            setPublishMode={model.setPublishMode}
            publishingBatch={model.publishingBatch}
            usedAi={model.usedAi}
            setUsedAi={model.setUsedAi}
          />

          {/* Publish Receipt Log */}
          {model.lastPublishResults.length > 0 && (
            <PublishReceiptLog lastPublishResults={model.lastPublishResults} />
          )}
        </div>
      )}

      {/* ================= TAB 2: OFFICIAL CREATOR PORTAL QR-CODE LOGIN & SPLIT-SCREEN ================= */}
      {model.subTab === 'portal' && (
        <div className="space-y-3">
          {/* 8-Platform QR Login Switcher & Persistent Auth Status */}
          <PortalPlatformPanel
            activePlatform={model.activePlatform}
            setActivePlatform={model.setActivePlatform}
            portalAuthMap={model.portalAuthMap}
            portalAuth={model.portalAuth}
            loggedInPlatformCount={model.loggedInPlatformCount}
            handleLogoutPortal={model.handleLogoutPortal}
            openOrSyncPortalView={model.openOrSyncPortalView}
            refreshAllPortalAuth={model.refreshAllPortalAuth}
            reloadCreatorPortal={reloadCreatorPortal}
            wide={portalWide}
            onToggleWide={() => setPortalWide((prev) => !prev)}
          />

          {/* 左：复制发布文本；右：官方后台。放大时收起左栏 */}
          <div className={`grid grid-cols-1 gap-4 items-stretch ${portalWide ? '' : 'lg:grid-cols-[320px_minmax(0,1fr)]'}`}>
            {!portalWide && (
              <PortalQueueAside
                chapters={chapters}
                activePortalChapter={model.activePortalChapter}
                setPortalChapterId={model.setPortalChapterId}
                activePlatform={model.activePlatform}
                pubConfig={model.pubConfig}
                copiedKey={model.copiedKey}
                aiDisclosureChecked={model.aiDisclosureChecked}
                setAiDisclosureChecked={model.setAiDisclosureChecked}
                handleCopyText={model.handleCopyText}
                handleMarkChapterPublished={model.handleMarkChapterPublished}
                fanqieLoggedIn={Boolean(model.portalAuthMap.fanqie?.loggedIn)}
                publishingBatch={model.publishingBatch}
                handlePublishToFanqie={model.handlePublishToFanqie}
                usedAi={model.usedAi}
                setUsedAi={model.setUsedAi}
              />
            )}

            {/* Right Native Sandboxed Creator Portal Host */}
            <PortalHostSection
              portalHostRef={model.portalHostRef}
              activePlatform={model.activePlatform}
              portalError={model.portalError}
              portalLoading={model.portalLoading}
              openOrSyncPortalView={model.openOrSyncPortalView}
            />
          </div>
        </div>
      )}

      {/* ================= TAB 3: OPEN API CONNECTORS & ECOSYSTEM ================= */}
      {model.subTab === 'connectors' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Connector Configuration (7 cols) */}
          <section className="lg:col-span-7 p-5 rounded-2xl bg-surface border border-border space-y-4">
            <ConnectorSelector
              pubConfig={model.pubConfig}
              setPubConfig={model.setPubConfig}
              showSecret={model.showSecret}
              setShowSecret={model.setShowSecret}
            />
            {/* Dynamic Form Fields */}
            <ConnectorFormFields
              pubConfig={model.pubConfig}
              setPubConfig={model.setPubConfig}
              showSecret={model.showSecret}
            />
            {/* Pre-Publish Quality Gate & Formatting Options */}
            <QualityGateOptions pubConfig={model.pubConfig} setPubConfig={model.setPubConfig} />

            {/* Test & Save Action Bar */}
            <ConnectorActionBar
              handleSavePublishConfig={model.handleSavePublishConfig}
              handleTestConnector={model.handleTestConnector}
              savingConfig={model.savingConfig}
              testingConnector={model.testingConnector}
            />
            {model.testConnectorResult && (
              <ConnectorTestResult testConnectorResult={model.testConnectorResult} />
            )}
          </section>

          {/* Right: Open-Source Ecosystem & Protocol Spec Card (5 cols) */}
          <EcosystemAside />
        </div>
      )}
    </div>
  );
}
