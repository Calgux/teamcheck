'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Users, PlusCircle, Clock, Link as LinkIcon, Sparkles, AlertTriangle, CheckCircle2, FileText, LogOut, ArrowRight, Trash2 } from 'lucide-react';

export default function Home() {
  const [team, setTeam] = useState<any>(null);
  const [memberName, setMemberName] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [existingTeams, setExistingTeams] = useState<any[]>([]);
  
  const [teamNameInput, setTeamNameInput] = useState('');
  const [courseNameInput, setCourseNameInput] = useState('');
  const [inviteCodeInput, setInviteCodeInput] = useState('');

  const [category, setCategory] = useState('자료조사');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState('60');
  const [evidenceUrl, setEvidenceUrl] = useState('');

  const [tasks, setTasks] = useState<any[]>([]);
  const [aiReport, setAiReport] = useState<any>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // 1. 새로고침 시 브라우저 저장소에서 기존 팀/이름 자동 복원
  useEffect(() => {
    const savedTeam = localStorage.getItem('teamcheck_team');
    const savedName = localStorage.getItem('teamcheck_member');
    if (savedTeam && savedName) {
      setTeam(JSON.parse(savedTeam));
      setMemberName(savedName);
    }
    supabase.from("teams").select("*").order("created_at", { ascending: false }).limit(10).then(({ data }) => { if (data) setExistingTeams(data); });
    setIsLoaded(true);
  }, []);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamNameInput || !memberName) return alert('팀 이름과 본인의 이름을 입력해주세요.');

    const randomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const { data, error } = await supabase
      .from('teams')
      .insert([{ name: teamNameInput, course_name: courseNameInput, invite_code: randomCode }])
      .select()
      .single();

    if (error) return alert('팀 생성 오류: ' + error.message);
    setTeam(data);
    localStorage.setItem('teamcheck_team', JSON.stringify(data));
    localStorage.setItem('teamcheck_member', memberName);
  };

  const handleJoinTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCodeInput || !memberName) return alert('초대 코드와 본인의 이름을 입력해주세요.');

    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .eq('invite_code', inviteCodeInput.toUpperCase().trim())
      .single();

    if (error || !data) return alert('존재하지 않는 초대 코드입니다.');
    setTeam(data);
    localStorage.setItem('teamcheck_team', JSON.stringify(data));
    localStorage.setItem('teamcheck_member', memberName);
  };

  const handleLeaveTeam = () => {
    localStorage.removeItem('teamcheck_team');
    localStorage.removeItem('teamcheck_member');
    setTeam(null);
    setTasks([]);
    supabase.from("teams").select("*").order("created_at", { ascending: false }).limit(10).then(({ data }) => { if (data) setExistingTeams(data); });
    setAiReport(null);
  };

  const fetchTasks = async (teamId: string) => {
    const { data } = await supabase
      .from('task_logs')
      .select('*')
      .eq('team_id', teamId)
      .order('created_at', { ascending: false });
    if (data) setTasks(data);
  };

  useEffect(() => {
    if (!team) return;

    fetchTasks(team.id);

    const channel = supabase
      .channel('realtime-tasks')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'task_logs', filter: `team_id=eq.${team.id}` },
        (payload) => {
          setTasks((prev) => {
            if (prev.some((t) => t.id === payload.new.id)) return prev;
            return [payload.new, ...prev];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [team]);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title) return alert('작업 제목을 입력해주세요.');

    const { data, error } = await supabase
      .from('task_logs')
      .insert([
        {
          team_id: team.id,
          member_name: memberName,
          category,
          title,
          description,
          duration_minutes: parseInt(duration) || 0,
          evidence_url: evidenceUrl,
        },
      ])
      .select()
      .single();

    if (error) return alert('작업 등록 실패: ' + error.message);

    // DB 저장 직후 화면 목록에도 즉시 추가
    if (data) {
      setTasks((prev) => {
        if (prev.some((t) => t.id === data.id)) return prev;
        return [data, ...prev];
      });
    }

    setTitle('');
    setDescription('');
    setEvidenceUrl('');
  };

  const handleAnalyzeAI = async () => {
    if (tasks.length === 0) return alert('분석할 작업 기록이 최소 1개 이상 필요합니다.');
    setIsAnalyzing(true);
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teamName: team.name,
          courseName: team.course_name,
          tasks,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setAiReport(data);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  if (!isLoaded) return null;

  if (!team) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-indigo-100 text-indigo-600 mb-2">
              <Users className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">TeamCheck</h1>
            <p className="text-sm text-slate-500">AI 기반 대학생 팀플 기여도 증빙 & 무임승차 방지</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">내 이름 (실명 권장)</label>
            <input
              type="text"
              placeholder="예: 김민수"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-slate-900"
            />
          </div>

          {existingTeams.length > 0 && (
            <div className="border-t pt-4">
              <h2 className="text-sm font-semibold text-slate-800 mb-2">작업 중인 팀 바로 입장하기</h2>
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {existingTeams.map((t) => (
                  <div key={t.id} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!memberName.trim()) return alert("먼저 위 [내 이름] 칸에 이름을 입력해주세요.");
                        setTeam(t);
                        localStorage.setItem("teamcheck_team", JSON.stringify(t));
                        localStorage.setItem("teamcheck_member", memberName.trim());
                      }}
                      className="flex-1 flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/50 transition text-left"
                    >
                      <div>
                        <span className="text-xs text-indigo-600 font-medium">{t.course_name || "팀플"}</span>
                        <p className="font-semibold text-sm text-slate-900">{t.name}</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    </button>
                    <button
                      type="button"
                      title="팀 삭제"
                      onClick={async () => {
                        if (!confirm(`[${t.name}] 팀과 모든 작업 기록을 삭제할까요?`)) return;
                        await supabase.from("task_logs").delete().eq("team_id", t.id);
                        const { error } = await supabase.from("teams").delete().eq("id", t.id);
                        if (error) return alert("삭제 실패: " + error.message);
                        setExistingTeams((prev) => prev.filter((item) => item.id !== t.id));
                      }}
                      className="p-3 rounded-xl border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-300 hover:bg-red-50 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="border-t pt-4">
            <h2 className="text-sm font-semibold text-slate-800 mb-3">새 팀 프로젝트 개설하기</h2>
            <form onSubmit={handleCreateTeam} className="space-y-3">
              <input
                type="text"
                placeholder="과목명 (예: 경영학원론)"
                value={courseNameInput}
                onChange={(e) => setCourseNameInput(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg text-sm text-slate-900"
              />
              <input
                type="text"
                placeholder="팀 이름 (예: A+ 가보자고 3조)"
                value={teamNameInput}
                onChange={(e) => setTeamNameInput(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg text-sm text-slate-900"
              />
              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-lg transition"
              >
                새 팀 만들기
              </button>
            </form>
          </div>

          <div className="border-t pt-4">
            <h2 className="text-sm font-semibold text-slate-800 mb-3">초대 코드로 기존 팀 참여하기</h2>
            <form onSubmit={handleJoinTeam} className="flex gap-2">
              <input
                type="text"
                placeholder="6자리 코드 입력"
                value={inviteCodeInput}
                onChange={(e) => setInviteCodeInput(e.target.value)}
                className="flex-1 px-4 py-2 border rounded-lg text-sm uppercase text-slate-900"
              />
              <button
                type="submit"
                className="bg-slate-800 hover:bg-slate-900 text-white font-medium px-4 py-2 rounded-lg text-sm transition"
              >
                입장
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20">
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-wrap justify-between items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">
                {team.course_name || '팀 프로젝트'}
              </span>
              <span className="text-xs text-slate-500">접속자: <strong>{memberName}</strong></span>
            </div>
            <h1 className="text-xl font-bold mt-1">{team.name}</h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right mr-2">
              <p className="text-xs text-slate-500">팀원 초대 코드</p>
              <p className="font-mono font-bold text-indigo-600 text-lg tracking-wider">{team.invite_code}</p>
            </div>
            <button
              onClick={handleAnalyzeAI}
              disabled={isAnalyzing}
              className="flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:opacity-90 text-white px-4 py-2.5 rounded-xl font-medium shadow-sm transition disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {isAnalyzing ? 'AI 분석 중...' : 'AI 기여도 정밀 분석'}
            </button>
            <button
              onClick={handleLeaveTeam}
              title="팀 나가기"
              className="p-2.5 text-slate-400 hover:text-slate-700 border rounded-xl transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-8 space-y-8">
        {aiReport && (
          <section className="bg-white rounded-2xl shadow-md border border-indigo-100 p-6 space-y-6">
            <div className="flex items-center justify-between border-b pb-4">
              <div className="flex items-center gap-2">
                <FileText className="w-6 h-6 text-indigo-600" />
                <h2 className="text-lg font-bold">AI 팀플 기여도 및 무임승차 검증 리포트</h2>
              </div>
              <button
                onClick={() => window.print()}
                className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg font-medium"
              >
                교수 제출용 PDF 인쇄/저장
              </button>
            </div>

            <div className="bg-indigo-50/70 p-4 rounded-xl text-sm text-slate-800 leading-relaxed">
              <strong>종합 평가:</strong> {aiReport.overall_summary}
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              {aiReport.members?.map((m: any, idx: number) => (
                <div
                  key={idx}
                  className={`p-4 rounded-xl border ${
                    m.free_rider_warning ? 'border-red-300 bg-red-50/40' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-bold text-base flex items-center gap-1.5">
                      {m.member_name}
                      {m.free_rider_warning ? (
                        <span className="inline-flex items-center gap-1 text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full">
                          <AlertTriangle className="w-3 h-3" /> 참여 저조 경고
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3" /> 정상 참여
                        </span>
                      )}
                    </span>
                    <span className="text-xl font-extrabold text-indigo-600">{m.contribution_percent}%</span>
                  </div>
                  <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden mb-3">
                    <div
                      className={`h-full ${m.free_rider_warning ? 'bg-red-500' : 'bg-indigo-600'}`}
                      style={{ width: `${m.contribution_percent}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-600 mb-2">{m.comment}</p>
                  <div className="text-xs text-slate-500">
                    주요 기여: {m.key_tasks?.join(', ')}
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-slate-100 p-4 rounded-xl text-xs text-slate-600">
              <strong>[교수님 제출용 공식 증빙 요약]</strong> {aiReport.professor_report_note}
            </div>
          </section>
        )}

        <div className="grid md:grid-cols-3 gap-8">
          <div className="md:col-span-1">
            <div className="bg-white p-6 rounded-2xl shadow-sm border space-y-4 sticky top-24">
              <h2 className="font-bold text-base flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-indigo-600" />
                오늘의 기여 활동 기록
              </h2>
              <form onSubmit={handleAddTask} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">작업 분야</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    <option value="자료조사">자료조사</option>
                    <option value="기획/아이디어">기획/아이디어</option>
                    <option value="문서작성/보고서">문서작성/보고서</option>
                    <option value="PPT/디자인">PPT/디자인</option>
                    <option value="발표/영상">발표/영상</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">수행한 작업 제목</label>
                  <input
                    type="text"
                    required
                    placeholder="예: 경쟁사 시장조사 자료 정리"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">상세 내용</label>
                  <textarea
                    rows={3}
                    placeholder="구체적으로 어떤 조사나 작업을 했는지 적어주세요."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">투입 시간 (분)</label>
                  <input
                    type="number"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">증빙 링크 (구글닥스, 노션, 피그마 등)</label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={evidenceUrl}
                    onChange={(e) => setEvidenceUrl(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-lg text-sm transition"
                >
                  타임라인에 기록 남기기
                </button>
              </form>
            </div>
          </div>

          <div className="md:col-span-2 space-y-4">
            <h2 className="font-bold text-base">실시간 팀 작업 타임라인 ({tasks.length}건)</h2>
            {tasks.length === 0 ? (
              <div className="bg-white border border-dashed rounded-2xl p-12 text-center text-slate-400 text-sm">
                아직 등록된 작업이 없습니다. 왼쪽에서 첫 번째 기여 활동을 기록해 보세요!
              </div>
            ) : (
              tasks.map((task) => (
                <div key={task.id} className="bg-white p-5 rounded-2xl shadow-sm border space-y-2">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{task.member_name}</span>
                      <span className="text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md font-medium">
                        {task.category}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {task.duration_minutes}분 ·{' '}
                      {new Date(task.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <h3 className="font-semibold text-base text-slate-800">{task.title}</h3>
                  {task.description && <p className="text-sm text-slate-600">{task.description}</p>}
                  {task.evidence_url && (
                    <a
                      href={task.evidence_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline pt-1"
                    >
                      <LinkIcon className="w-3.5 h-3.5" /> 증빙 결과물 링크 열기
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
