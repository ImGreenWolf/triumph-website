'use client'

import { hydrate } from 'echarts/ssr/client/index'
import { useEffect, useRef, useState } from 'react'

type HoverState = {
  text: string
  x: number
  y: number
}

/**
 * Adds the hover layer to a server-rendered chart: ECharts tags every data mark
 * with its series and data index, and tooltips[series][data] holds the text.
 */
export function ChartHover(props: { children: React.ReactNode; tooltips: string[][] }) {

  const rootRef           = useRef<HTMLDivElement>(null)
  const tooltipsRef       = useRef(props.tooltips)
  const [hover, setHover] = useState<HoverState | null>(null)

  useEffect(() => {
    tooltipsRef.current = props.tooltips
  }, [props.tooltips])

  useEffect(() => {
    const root = rootRef.current

    if (!root)
      return

    // Listeners read the latest tooltips through the ref, so they are attached only once.
    root.querySelectorAll<HTMLElement>('[data-chart-mode]').forEach((frame) => {
      hydrate(frame, {
        on: {
          mouseout() {
            setHover(null)
          },
          mouseover(params) {
            const text = tooltipsRef.current[params.seriesIndex ?? -1]?.[params.dataIndex ?? -1]

            if (!text)
              return

            const bounds = root.getBoundingClientRect()
            const event  = params.event as MouseEvent

            setHover({ text, x: event.clientX - bounds.left, y: event.clientY - bounds.top })
          },
        },
      })
    })
  }, [])

  return (
    <div className="dash-chart" ref={rootRef}>
      {props.children}
      {hover ? (
        <div className="dash-chart__tooltip" role="tooltip" style={{ left: hover.x, top: hover.y }}>
          {hover.text}
        </div>
      ) : null}
    </div>
  )
}
