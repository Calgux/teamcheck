import './globals.css';

export const metadata = {
  title: 'TeamCheck - 팀플 기여도 증빙 서비스',
  description: 'AI 기반 대학생 팀플 기여도 정량 분석 및 무임승차 방지',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
