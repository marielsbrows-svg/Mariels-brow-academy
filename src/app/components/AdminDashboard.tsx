import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Users, DollarSign, Mail, TrendingUp, FileText, CheckCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { CourseManagement } from './CourseManagement';
import { AdminEnrollments, loadEnrollmentData, type EnrollmentData } from './AdminEnrollments';

const DISP_CSS = `
.mba-admin .disp,.mba-admin .display{overflow-wrap:break-word;}
@media (max-width:640px){.mba-admin h1.disp,.mba-admin h1.display{font-size:clamp(24px,7.4vw,40px)!important;}.mba-admin h2.disp,.mba-admin h2.display{font-size:clamp(17px,5.2vw,28px)!important;}.mba-admin h3.disp,.mba-admin h3.display{font-size:clamp(16px,5vw,22px)!important;}.mba-admin .grid-cols-3:not(.cards){grid-template-columns:1fr!important;}}
.mba-admin h1,.mba-admin h2,.mba-admin h3,.mba-admin h4,.mba-admin p,.mba-admin label,.mba-admin input,.mba-admin textarea,.mba-admin select,.mba-admin button{font-family:inherit;}
.mba-admin{background:#f5f4f1;font-family:'Anonymous Pro','Courier New',monospace;font-weight:400;color:#191a1e;-webkit-font-smoothing:antialiased;}
.mba-admin .disp{font-family:'Horizon','Arial Black',Arial,sans-serif;font-weight:400;text-transform:uppercase;letter-spacing:0;line-height:1.08;line-height:0.98;}
`;

export const AdminDashboard = () => {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    paidStudents: 0,
    totalRevenue: 0,
    freeClass: 0,
    totalEnrollments: 0,
  });
  const [enrollData, setEnrollData] = useState<EnrollmentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'enrollments' | 'courses' | 'submissions'>('enrollments');
  const [submissions, setSubmissions] = useState<any[]>([]);

  useEffect(() => {
    if (!isAdmin) { navigate('/dashboard'); return; }
    fetchStats();
    fetchSubmissions();
  }, [isAdmin]);

  const fetchStats = async () => {
    try {
      const data = await loadEnrollmentData();
      setEnrollData(data);
      const real = data.rows.filter(r => !r.isTest);
      const paidStudents = new Set(real.filter(r => r.kind === 'paid').map(r => r.userId)).size;
      const freeEmails = new Set<string>([
        ...real.filter(r => r.kind === 'free').map(r => r.email.toLowerCase()),
        ...data.emails.filter(e => !e.isTest).map(e => e.email),
      ].filter(Boolean));
      setStats({ paidStudents, totalRevenue: data.revenue, freeClass: freeEmails.size, totalEnrollments: real.length });
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoading(false);
    }
  };
  const fetchSubmissions = async () => {
    try {
      const { data } = await supabase
        .from('submissions')
        .select(`*, assignments (title, max_score, lessons (title)), profiles (full_name, email)`)
        .order('submitted_at', { ascending: false });
      setSubmissions(data || []);
    } catch (error) {
      console.error('Error fetching submissions:', error);
    }
  };

  if (!isAdmin) return null;

  const statCards = [
    { icon: Users, value: stats.paidStudents, label: 'Paid Students', format: (v: number) => v.toString() },
    { icon: DollarSign, value: stats.totalRevenue, label: 'Total Revenue', format: (v: number) => `$${v.toLocaleString()}` },
    { icon: Mail, value: stats.freeClass, label: 'Free Class Sign-ups', format: (v: number) => v.toString() },
    { icon: TrendingUp, value: stats.totalEnrollments, label: 'Enrollments', format: (v: number) => v.toString() },
  ];

  const tabs = [
    { key: 'enrollments', label: 'Enrollments' },
    { key: 'courses', label: 'Course Management' },
    { key: 'submissions', label: 'Student Submissions' },
  ] as const;

  return (
    <div className="mba-admin min-h-screen bg-[#f5f4f1] pt-24 pb-20">
      <style>{DISP_CSS}</style>
      <div className="max-w-7xl mx-auto px-8">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-16 pb-12 border-b border-stone-200"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="w-5 h-px bg-stone-400" />
            <span className="text-[0.58rem] tracking-[0.25em] uppercase text-stone-500">Admin Portal</span>
          </div>
          <h1 className="disp text-3xl md:text-4xl text-[#191a1e] leading-none">
            Admin Dashboard
          </h1>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-stone-200 mb-16">
          {statCards.map(({ icon: Icon, value, label, format }, i) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="bg-white px-8 py-6 flex items-center gap-5"
            >
              <div className="w-10 h-10 border border-stone-300 flex items-center justify-center flex-shrink-0">
                <Icon className="w-4 h-4 text-[#191a1e]" />
              </div>
              <div>
                <div className="disp text-2xl text-[#191a1e]">
                  {loading ? '—' : format(value)}
                </div>
                <div className="text-[0.55rem] tracking-[0.2em] uppercase text-stone-500 mt-0.5">{label}</div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-0 border-b border-stone-200 mb-12">
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-6 py-4 text-[0.6rem] tracking-[0.2em] uppercase transition-all relative ${
                activeTab === tab.key ? 'text-[#191a1e]' : 'text-stone-400 hover:text-stone-700'
              }`}
            >
              {tab.label}
              {activeTab === tab.key && <div className="absolute bottom-0 left-0 right-0 h-px bg-[#191a1e]" />}
            </button>
          ))}
        </div>

        {/* ── ENROLLMENTS TAB ── */}
        {activeTab === 'enrollments' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <AdminEnrollments data={enrollData} />
          </motion.div>
        )}

        {/* ── COURSE MANAGEMENT TAB ── */}
        {activeTab === 'courses' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <CourseManagement />
          </motion.div>
        )}

        {/* ── SUBMISSIONS TAB ── */}
        {activeTab === 'submissions' && (
          <div>
            <div className="flex items-center gap-3 mb-8">
              <div className="w-5 h-px bg-stone-400" />
              <span className="text-[0.58rem] tracking-[0.25em] uppercase text-stone-500">Student Submissions</span>
            </div>

            {submissions.length > 0 ? (
              <div className="space-y-px bg-stone-200">
                {submissions.map((submission) => (
                  <div key={submission.id} className="bg-white p-8">

                    {/* Header */}
                    <div className="flex items-start justify-between gap-4 mb-6 pb-6 border-b border-stone-200">
                      <div>
                        <h3 className="disp text-lg text-[#191a1e] mb-1">
                          {submission.assignments?.title || 'Unknown Assignment'}
                        </h3>
                        <div className="space-y-1">
                          <p className="text-xs text-stone-500 tracking-wide">
                            Lesson: {submission.assignments?.lessons?.title || 'Unknown'}
                          </p>
                          <p className="text-xs text-stone-500 tracking-wide">
                            Student: {submission.profiles?.full_name || submission.profiles?.email || 'Unknown'}
                          </p>
                          <p className="text-[0.55rem] text-stone-400 tracking-wide uppercase">
                            {new Date(submission.submitted_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <span className={`px-3 py-1 text-[0.52rem] tracking-[0.15em] uppercase flex-shrink-0 ${
                        submission.status === 'graded'
                          ? 'bg-[#191a1e] text-white'
                          : 'border border-stone-300 text-stone-500'
                      }`}>
                        {submission.status === 'graded' ? 'Graded' : 'Pending Review'}
                      </span>
                    </div>

                    {/* Written Response */}
                    {submission.submission_text && (
                      <div className="bg-stone-100 px-5 py-4 mb-4">
                        <p className="text-[0.58rem] tracking-[0.15em] uppercase text-stone-500 mb-2">Written Response</p>
                        <p className="text-xs text-[#191a1e] leading-relaxed whitespace-pre-wrap">
                          {submission.submission_text}
                        </p>
                      </div>
                    )}

                    {/* File */}
                    {submission.file_url && (
                      <div className="mb-4">
                        <a
                          href={submission.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 text-[0.6rem] tracking-[0.15em] uppercase text-stone-600 hover:text-[#191a1e] transition-colors"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          View Submitted File
                        </a>
                      </div>
                    )}

                    {/* Grade */}
                    {submission.status === 'graded' && (
                      <div className="flex items-center gap-3 pt-4 border-t border-stone-200">
                        <CheckCircle className="w-4 h-4 text-[#191a1e]" />
                        <span className="text-xs text-[#191a1e]">
                          Score: {submission.score}/{submission.assignments?.max_score}
                        </span>
                        {submission.feedback && (
                          <span className="text-xs text-stone-500">· {submission.feedback}</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="border border-stone-200 bg-white p-16 text-center">
                <FileText className="w-10 h-10 mx-auto mb-5 text-stone-300" />
                <h3 className="disp text-xl text-[#191a1e] mb-3">
                  No Submissions Yet
                </h3>
                <p className="text-xs text-stone-500 tracking-wide">
                  Student assignment submissions will appear here
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
