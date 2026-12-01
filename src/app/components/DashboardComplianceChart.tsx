'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { COMPLIANCE_TREND } from '@/lib/mockData';
import { api } from '@/lib/api';
import { useDeepPageCms } from '@/lib/deepPageCms';
import { useAuth } from '@/lib/authContext';

const ComplianceTrendChart = dynamic(() => import('./ComplianceTrendChart'), {
  ssr: false,
  loading: () => (
    <div
      className="animate-pulse rounded-xl"
      style={{ height: 220, background: 'var(--surface2)' }}
    />
  ),
});

export default function DashboardComplianceChart() {
  const { userAssignedProperties, isPropertyAccessible } = useAuth();
  const cms = useDeepPageCms('overview');
  const [liveCompliance, setLiveCompliance] = useState<any[] | null>(null);

  useEffect(() => {
    const fetchLive = async () => {
      try {
        const res = await api.compliance.getAll();
        if (res.success && Array.isArray(res.data)) {
          setLiveCompliance(res.data);
        }
      } catch {}
    };
    fetchLive();
    window.addEventListener('samko:data-changed', fetchLive);
    return () => window.removeEventListener('samko:data-changed', fetchLive);
  }, []);

  const isRestricted = !userAssignedProperties.includes('all') && userAssignedProperties.length > 0;
  const title =
    cms.sections?.complianceChart?.title ||
    (isRestricted
      ? 'Assigned Properties Compliance Score – 12 Week Trend'
      : 'Group Compliance Score – 12 Week Trend');
  const defaultSub = isRestricted
    ? `Average compliance % across ${userAssignedProperties.length === 1 ? userAssignedProperties[0] : `${userAssignedProperties.length} assigned properties`}`
    : 'Average compliance % across all UK properties';
  const subtitle = cms.sections?.complianceChart?.subtitle
    ? cms.sections.complianceChart.subtitle.replace(
        /across all 5 properties/gi,
        isRestricted
          ? `across ${userAssignedProperties.length === 1 ? userAssignedProperties[0] : `${userAssignedProperties.length} assigned properties`}`
          : 'across all UK properties'
      )
    : defaultSub;

  const baseChartData =
    cms.chartData && cms.chartData.length > 0
      ? cms.chartData.map((pt) => ({
          week: pt.week,
          score: pt.compliance,
          critical: pt.critical,
          warnings: 0,
        }))
      : COMPLIANCE_TREND;

  const chartData = React.useMemo(() => {
    if (!liveCompliance || liveCompliance.length === 0) return baseChartData;
    const scoped = liveCompliance.filter((c) =>
      isPropertyAccessible(c.site || c.hotel || c.property)
    );
    if (scoped.length === 0) return baseChartData;
    const ok = scoped.filter((c) => c.status === 'ok' || c.status === 'compliant').length;
    const crit = scoped.filter(
      (c) => c.status === 'critical' || c.status === 'overdue' || c.riskRating === 'critical'
    ).length;
    const warn = scoped.filter((c) => c.status === 'warning' || c.status === 'expiring-soon').length;
    const score = Math.round((ok / scoped.length) * 100);
    return [
      ...baseChartData.slice(0, -1),
      { week: 'Live', score, critical: crit, warnings: warn },
    ];
  }, [baseChartData, liveCompliance, isPropertyAccessible]);

  return (
    <div className="samko-card mb-5" style={{ padding: '18px 20px' }}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2
            className="font-head text-foreground"
            style={{
              fontSize: 13,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
            }}
          >
            {title}
          </h2>
          <p className="text-muted-foreground" style={{ fontSize: 11, marginTop: 2 }}>
            {subtitle}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {[
            { color: 'var(--primary)', label: 'Compliance %' },
            { color: 'var(--critical)', label: 'Critical items' },
          ]?.map((leg) => (
            <div key={`legend-${leg?.label}`} className="flex items-center gap-1.5">
              <span
                className="rounded-full"
                style={{ width: 8, height: 8, background: leg?.color, display: 'inline-block' }}
              />
              <span className="text-muted-foreground" style={{ fontSize: 11 }}>
                {leg?.label}
              </span>
            </div>
          ))}
        </div>
      </div>
      <ComplianceTrendChart data={chartData} />
    </div>
  );
}
