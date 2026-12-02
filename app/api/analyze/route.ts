import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GOOGLE_AI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: '서버에 GOOGLE_AI_API_KEY가 설정되지 않았습니다.' }, { status: 500 });
    }

    const { teamName, courseName, tasks } = await req.json();

    if (!tasks || tasks.length === 0) {
      return NextResponse.json({ error: '분석할 작업 기록이 없습니다.' }, { status: 400 });
    }

    const listRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
    );
    const listData = await listRes.json();

    if (!listRes.ok) {
      throw new Error(listData?.error?.message || 'API 키 인증에 실패했습니다.');
    }

    const availableModels: string[] = (listData.models || [])
      .filter((m: any) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m: any) => m.name.replace('models/', ''));

    const preferredOrder = [
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-3-flash-preview',
      'gemini-2.5-pro',
      'gemini-2.0-flash',
    ];

    const targetModels = [
      ...preferredOrder.filter((name) => availableModels.includes(name)),
      ...availableModels.filter((name) => name.includes('gemini') && !preferredOrder.includes(name)),
    ];

    if (targetModels.length === 0) {
      throw new Error(`사용 가능한 Gemini 모델이 없습니다. (목록: ${availableModels.join(', ')})`);
    }

    const prompt = `
    당신은 대학생 팀프로젝트 기여도 정량 평가 및 무임승차 검증 전문 AI입니다.
    아래 [프로젝트 정보]와 [팀원 작업 타임라인]을 객관적으로 분석하여 평가 리포트를 작성하세요.

    [과목명]: ${courseName || '미입력'}
    [팀명]: ${teamName}
    [작업 기록 목록]:
    ${JSON.stringify(tasks, null, 2)}

    반드시 아래 JSON 형식으로만 응답하세요 (마크다운 기호 없이 순수 JSON만 반환):
    {
      "overall_summary": "전체 프로젝트 진행 상황 및 팀 협업 종합 평가 (2~3문장)",
      "members": [
        {
          "member_name": "팀원 이름",
          "contribution_percent": 50,
          "total_minutes": 120,
          "key_tasks": ["주요 수행 작업 1", "주요 수행 작업 2"],
          "free_rider_warning": false,
          "comment": "해당 팀원의 실질적 기여도 및 성실도에 대한 객관적 코멘트"
        }
      ],
      "professor_report_note": "교수님 제출용 공식 증빙 요약 문구"
    }
    `;

    const genAI = new GoogleGenerativeAI(apiKey);
    let text = '';
    let lastError: any = null;

    for (const modelName of targetModels) {
      try {
        const model = genAI.getGenerativeModel({ model: modelName });
        const result = await model.generateContent(prompt);
        text = result.response.text();
        if (text) break;
      } catch (e) {
        lastError = e;
      }
    }

    if (!text) {
      throw new Error(lastError?.message || '모델 호출에 실패했습니다.');
    }

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    const parsedData = jsonMatch ? JSON.parse(jsonMatch[0]) : null;

    if (!parsedData) {
      throw new Error('AI 응답 형식이 올바르지 않습니다.');
    }

    return NextResponse.json(parsedData);
  } catch (error: any) {
    console.error('AI Analysis Error:', error);
    return NextResponse.json(
      { error: `AI 분석 오류: ${error?.message || '알 수 없는 오류'}` },
      { status: 500 }
    );
  }
}
