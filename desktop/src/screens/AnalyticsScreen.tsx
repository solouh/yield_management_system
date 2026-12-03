import { useMemo } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import { Link } from 'react-router-dom'
import { EChart } from '../components/EChart'
import { PageHeader } from '../components/PageHeader'
import type { AnalyticsData } from '../data/types'
import { formatDate } from '../domain/time'
import { WeightUnit } from '../domain/types'
import { formatWeight } from '../domain/weightUnits'

const COLORS = {
  live: '#1fc7a9',
  carcass: '#4f86f7',
  cut: '#f0a13b',
  axis: '#7c8982',
  grid: 'rgba(124, 137, 130, 0.16)',
}

function weightLabel(value: number): string {
  return `${value.toFixed(0)} kg`
}

export function AnalyticsScreen({ data }: { data: AnalyticsData }) {
  const labels = data.batches.map((batch) => batch.batchNumber.replace('B-', ''))
  const live = data.batches.map((batch) => Number(batch.liveWeightKg.toFixed(1)))
  const carcass = data.batches.map((batch) => Number(batch.carcassWeightKg.toFixed(1)))
  const cuts = data.batches.map((batch) => Number(batch.cutWeightKg.toFixed(1)))

  const weightOption = useMemo<EChartsCoreOption>(
    () => ({
      color: [COLORS.live, COLORS.carcass, COLORS.cut],
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(18, 24, 21, 0.94)',
        borderWidth: 0,
        textStyle: { color: '#eef2f0', fontSize: 11 },
        valueFormatter: (value: unknown) => `${Number(value).toFixed(1)} kg`,
      },
      legend: {
        top: 0,
        right: 0,
        icon: 'roundRect',
        itemWidth: 10,
        itemHeight: 6,
        itemGap: 14,
        textStyle: { color: COLORS.axis, fontSize: 10, fontWeight: 600 },
      },
      grid: { left: 8, right: 12, top: 34, bottom: 4, containLabel: true },
      xAxis: {
        type: 'category',
        data: labels,
        axisTick: { show: false },
        axisLine: { lineStyle: { color: COLORS.grid } },
        axisLabel: { color: COLORS.axis, fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: COLORS.axis, fontSize: 10, formatter: weightLabel },
        splitLine: { lineStyle: { color: COLORS.grid } },
      },
      series: [
        {
          name: 'Live',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          data: live,
          lineStyle: { width: 2.5 },
          itemStyle: { color: COLORS.live },
          areaStyle: { color: 'rgba(31, 199, 169, 0.18)' },
        },
        {
          name: 'Carcass',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          data: carcass,
          lineStyle: { width: 2.5 },
          itemStyle: { color: COLORS.carcass },
          areaStyle: { color: 'rgba(79, 134, 247, 0.14)' },
        },
        {
          name: 'Cuts',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          data: cuts,
          lineStyle: { width: 2.5 },
          itemStyle: { color: COLORS.cut },
          areaStyle: { color: 'rgba(240, 161, 59, 0.12)' },
        },
      ],
    }),
    [labels, live, carcass, cuts],
  )

  const yieldOption = useMemo<EChartsCoreOption>(
    () => ({
      color: [COLORS.carcass, COLORS.cut],
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(18, 24, 21, 0.94)',
        borderWidth: 0,
        textStyle: { color: '#eef2f0', fontSize: 11 },
        valueFormatter: (value: unknown) => `${Number(value).toFixed(1)}%`,
      },
      legend: {
        top: 0,
        right: 0,
        icon: 'roundRect',
        itemWidth: 10,
        itemHeight: 6,
        itemGap: 14,
        textStyle: { color: COLORS.axis, fontSize: 10, fontWeight: 600 },
      },
      grid: { left: 8, right: 12, top: 34, bottom: 4, containLabel: true },
      xAxis: {
        type: 'category',
        data: labels,
        axisTick: { show: false },
        axisLine: { lineStyle: { color: COLORS.grid } },
        axisLabel: { color: COLORS.axis, fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        max: 100,
        axisLabel: { color: COLORS.axis, fontSize: 10, formatter: '{value}%' },
        splitLine: { lineStyle: { color: COLORS.grid } },
      },
      series: [
        {
          name: 'Carcass yield',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          data: data.batches.map((batch) => batch.carcassYieldPct),
          lineStyle: { width: 2.5 },
          itemStyle: { color: COLORS.carcass },
          areaStyle: { color: 'rgba(79, 134, 247, 0.14)' },
        },
        {
          name: 'Cut yield',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          data: data.batches.map((batch) => batch.cutYieldPct),
          lineStyle: { width: 2.5 },
          itemStyle: { color: COLORS.cut },
          areaStyle: { color: 'rgba(240, 161, 59, 0.12)' },
        },
      ],
    }),
    [labels, data.batches],
  )

  return (
    <div className="page analytics-page">
      <PageHeader
        description="Completed batches only. Yield is calculated against live weight."
        eyebrow="Reporting"
        title="Analytics"
        actions={
          <Link className="button button--ghost button--small" to="/batches">
            Batch book
            <span aria-hidden="true">→</span>
          </Link>
        }
      />

      {data.batches.length === 0 ? (
        <section className="empty-state empty-state--large">
          <strong>No completed batches yet</strong>
          <p className="muted">Finish a batch and its weights and yields appear here.</p>
        </section>
      ) : (
        <>
          <section className="analytics-kpis" aria-label="Completed batch totals">
            <article className="analytics-kpi">
              <span>Batches</span>
              <strong>{data.totals.batches}</strong>
              <small>{data.totals.packages.toLocaleString('en-US')} packs</small>
            </article>
            <article className="analytics-kpi">
              <span>Head processed</span>
              <strong>{data.totals.headCount.toLocaleString('en-US')}</strong>
              <small>{formatWeight(data.totals.liveWeightKg, WeightUnit.Kilograms)} live</small>
            </article>
            <article className="analytics-kpi">
              <span>Carcass yield</span>
              <strong>{data.totals.carcassYieldPct.toFixed(1)}%</strong>
              <small>{formatWeight(data.totals.carcassWeightKg, WeightUnit.Kilograms)}</small>
            </article>
            <article className="analytics-kpi">
              <span>Cut yield</span>
              <strong>{data.totals.cutYieldPct.toFixed(1)}%</strong>
              <small>{formatWeight(data.totals.cutWeightKg, WeightUnit.Kilograms)}</small>
            </article>
          </section>

          <div className="analytics-charts">
            <section className="panel analytics-panel">
              <div className="panel__heading">
                <h2>Weight flow by batch</h2>
                <span className="muted">Live → carcass → cuts</span>
              </div>
              <EChart option={weightOption} />
            </section>

            <section className="panel analytics-panel">
              <div className="panel__heading">
                <h2>Yield trend</h2>
                <span className="muted">Percent of live weight</span>
              </div>
              <EChart option={yieldOption} />
            </section>
          </div>

          <div className="analytics-lower">
            <section className="panel">
              <div className="panel__heading">
                <h2>Owner performance</h2>
                <span className="muted">{data.owners.length} owners</span>
              </div>
              <div className="table-wrap">
                <table className="data-table analytics-table">
                  <thead>
                    <tr>
                      <th>Owner</th>
                      <th className="numeric">Batches</th>
                      <th className="numeric">Head</th>
                      <th className="numeric">Live</th>
                      <th className="numeric">Cut</th>
                      <th>Carcass yield</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.owners.map((owner) => (
                      <tr key={owner.ownerName}>
                        <td>{owner.ownerName}</td>
                        <td className="numeric">{owner.batches}</td>
                        <td className="numeric">{owner.headCount}</td>
                        <td className="numeric">
                          {formatWeight(owner.liveWeightKg, WeightUnit.Kilograms)}
                        </td>
                        <td className="numeric">
                          {formatWeight(owner.cutWeightKg, WeightUnit.Kilograms)}
                        </td>
                        <td>
                          <div className="owner-yield">
                            <span className="owner-yield__track">
                              <span
                                className="owner-yield__fill"
                                style={{ width: `${Math.min(100, owner.carcassYieldPct)}%` }}
                              />
                            </span>
                            {owner.carcassYieldPct.toFixed(1)}%
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="panel">
              <div className="panel__heading">
                <h2>Completed batches</h2>
                <span className="muted">Newest last</span>
              </div>
              <div className="table-wrap">
                <table className="data-table analytics-table">
                  <thead>
                    <tr>
                      <th>Batch</th>
                      <th>Owner</th>
                      <th>Completed</th>
                      <th className="numeric">Head</th>
                      <th className="numeric">Carcass</th>
                      <th className="numeric">Yield</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.batches.map((batch) => (
                      <tr key={batch.batchNumber}>
                        <td>
                          <Link className="table-link" to={`/batches/${batch.batchId}`}>
                            {batch.batchNumber}
                          </Link>
                        </td>
                        <td>{batch.ownerName}</td>
                        <td>{formatDate(batch.completedAt)}</td>
                        <td className="numeric">{batch.headCount}</td>
                        <td className="numeric">
                          {formatWeight(batch.carcassWeightKg, WeightUnit.Kilograms)}
                        </td>
                        <td className="numeric">{batch.carcassYieldPct.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  )
}
