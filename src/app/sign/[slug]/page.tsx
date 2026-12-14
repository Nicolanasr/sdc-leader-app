import PetitionSignClient from './PetitionSignClient'

export const metadata = {
  title: 'كتاب رسمي وتواقيع القيادة • ص ٢٠٢٦/٤٧',
  description: 'الكتاب الرسمي وتواقيع أعضاء قيادة فوج سان جان مارك – جبيل.',
}

export default async function PublicSignPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  return <PetitionSignClient slug={slug || '2026-47'} />
}
