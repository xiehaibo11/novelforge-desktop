import { useMemo } from 'react';
import type { PublishCenterViewProps } from './types';
import { usePublishFormState } from './usePublishFormState';
import { usePublishSync, type PublishSyncState } from './usePublishSync';
import { usePortalSync } from './usePortalSync';
import { useScheduleActions, type ScheduleActions } from './useScheduleActions';
import { usePublishActions, type PublishActions } from './usePublishActions';
import { usePortalActions, type PortalActions } from './usePortalActions';
import type { PortalSync, PublishFormState } from './types';

export interface PublishCenterModel
  extends PublishFormState,
    PublishSyncState,
    PortalSync,
    ScheduleActions,
    PublishActions,
    PortalActions {
  readonly connectorConfigured: boolean;
}

/** 发布中心状态与动作的组合；hook 调用顺序与原视图一致，不可调换。 */
export function usePublishCenter(options: PublishCenterViewProps): PublishCenterModel {
  const form = usePublishFormState(options);
  const sync = usePublishSync(options, form);
  const portal = usePortalSync(options, form);
  const { pubConfig, portalAuthMap } = form;
  const fanqieLoggedIn = Boolean(portalAuthMap.fanqie?.loggedIn);
  const connectorConfigured = useMemo(() => {
    if (pubConfig.activeConnector === 'fanqie') return fanqieLoggedIn;
    if (pubConfig.activeConnector === 'webhook') {
      return /^https?:\/\//i.test(pubConfig.webhookUrl.trim());
    }
    if (pubConfig.activeConnector === 'wordpress') {
      return (
        /^https?:\/\//i.test(pubConfig.wpSiteUrl.trim()) &&
        pubConfig.wpUsername.trim().length > 0 &&
        pubConfig.wpAppPassword.trim().length > 0
      );
    }
    return (
      pubConfig.githubOwner.trim().length > 0 &&
      pubConfig.githubRepo.trim().length > 0 &&
      pubConfig.githubToken.trim().length > 0
    );
  }, [pubConfig, fanqieLoggedIn]);
  const schedule = useScheduleActions(options, form);
  const publish = usePublishActions(options, form);
  const portalActions = usePortalActions(options, form, portal);

  return { ...form, ...sync, ...portal, connectorConfigured, ...schedule, ...publish, ...portalActions };
}
