import { Empty, Page } from '@/ui/Page'

export function ComingSoon(props: { title: string }) {
  return (
    <Page title={props.title}>
      <Empty>Раздел в разработке</Empty>
    </Page>
  )
}
