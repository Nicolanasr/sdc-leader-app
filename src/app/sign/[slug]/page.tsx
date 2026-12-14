import type { Metadata } from 'next'
import PetitionSignClient from './PetitionSignClient'

const PAGE_TITLE = 'تواقيع قيادة فوج سان جان مارك – جبيل | كتاب رسمي ص ٢٠٢٦/٤٧'
const PAGE_DESCRIPTION =
  'صفحة التوقيع الرسمية لأعضاء قيادة فوج سان جان مارك – جبيل على الكتاب المرفوع إلى القيادة العامة لجمعية كشافة الأرز (رقم ص ٢٠٢٦/٤٧ بتاريخ ٢٠٢٦/١٢/١٤). يُرجى الدخول وإدخال الاسم والصفة والتوقيع.'

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    type: 'website',
    locale: 'ar_LB',
    siteName: 'جمعية كشافة الأرز – فوج سان جان مارك',
    images: [
      {
        url: '/sdc-logo.png',
        width: 597,
        height: 604,
        alt: 'شعار جمعية كشافة الأرز',
      },
    ],
  },
  twitter: {
    card: 'summary',
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: ['/sdc-logo.png'],
  },
}

export default async function PublicSignPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  return <PetitionSignClient slug={slug || '2026-47'} />
}
