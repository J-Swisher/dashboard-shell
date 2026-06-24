/**
 * WindowLayout — pop-out window frame: header / workspace / footer (no nav or
 * side panels). The workspace bootstraps with the tab that was popped out.
 */
import type { ReactNode } from 'react'
import Workspace from '../../workspace/Workspace'
import { Header } from '../header/Header'
import { Footer } from '../footer/Footer'
import { useWindow } from '../providers/WindowProvider'

export function WindowLayout({
  headerContent,
  footerContent
}: {
  headerContent?: ReactNode
  footerContent?: ReactNode
}) {
  const { urlParams } = useWindow()
  const tabId = urlParams['tabId'] ?? null
  const tabTitle = urlParams['tabTitle'] ?? 'Tab'
  const groupId = urlParams['groupId'] ?? undefined
  const componentState = urlParams['componentState'] ? JSON.parse(urlParams['componentState']) : {}

  return (
    <div className="shell-root shell-root--popout">
      <Header compact>{headerContent}</Header>
      <div className="shell-body shell-body--popout">
        <Workspace initialTab={tabId ? { tabId, tabTitle, componentState, groupId } : undefined} />
      </div>
      <Footer>{footerContent}</Footer>
    </div>
  )
}
