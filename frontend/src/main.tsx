import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Filter,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingUp,
  UserRoundCheck,
  XCircle,
} from 'lucide-react';
import './styles.css';

type Skill = {
  title: string;
  type?: string | null;
  proficiency_level?: string | null;
  code?: string | null;
};

type RoleSummary = {
  id: string;
  title: string;
  sector: string;
  track: string;
  skill_count: number;
};

type RoleDetail = RoleSummary & {
  description?: string | null;
  performance_expectation?: string | null;
  skills: Skill[];
};

type PriorityMissingSkill = {
  title: string;
  frequency: number;
  reason: string;
};

type LiveDemand = {
  openings: number;
  fetched_at: string;
};

type Recommendation = {
  role: RoleSummary;
  score: number;
  match_percent: number;
  shared_skill_count: number;
  missing_skill_count: number;
  shared_skills: string[];
  missing_skills: string[];
  priority_missing_skills: PriorityMissingSkill[];
  other_missing_skills: string[];
  live_demand: LiveDemand | null;
};

type RecommendationResponse = {
  source_role: RoleDetail;
  recommendations: Recommendation[];
};

type AssessmentSummary = {
  confirmed_skills: string[];
  custom_skills: string[];
  assessed_skill_count: number;
  source_role_skill_count: number;
};

type SelfAssessmentRecommendationResponse = RecommendationResponse & {
  assessment: AssessmentSummary;
};

const api = {
  async roles(query: string): Promise<RoleSummary[]> {
    const params = new URLSearchParams({ query, limit: '12' });
    const response = await fetch(`/api/roles?${params}`);
    if (!response.ok) throw new Error('Could not load roles');
    return response.json();
  },
  async role(roleId: string): Promise<RoleDetail> {
    const response = await fetch(`/api/roles/${roleId}`);
    if (!response.ok) throw new Error('Could not load role');
    return response.json();
  },
  async assessedRecommendations(payload: {
    source_role_id: string;
    confirmed_skills: string[];
    custom_skills: string[];
  }): Promise<SelfAssessmentRecommendationResponse> {
    const response = await fetch('/api/self-assessment/recommendations?limit=8', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error('Could not load recommendations');
    return response.json();
  },
};

const normaliseSkill = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();

function RoleLabel({ role }: { role: RoleSummary }) {
  return (
    <span>
      <strong>{role.title}</strong>
      <span>{role.sector} / {role.track}</span>
    </span>
  );
}

function StageStepper({
  selectedRole,
  hasResult,
}: {
  selectedRole: boolean;
  hasResult: boolean;
}) {
  const steps = [
    { label: 'Pick role', icon: BriefcaseBusiness, done: selectedRole, active: !selectedRole },
    { label: 'Confirm skills', icon: ClipboardCheck, done: hasResult, active: selectedRole && !hasResult },
    { label: 'Compare pivots', icon: Target, done: hasResult, active: hasResult },
  ];

  return (
    <div className="stage-stepper" aria-label="Assessment steps">
      {steps.map((step, index) => {
        const Icon = step.icon;
        return (
          <div
            className={`stage-step ${step.active ? 'active' : ''} ${step.done ? 'done' : ''}`}
            key={step.label}
          >
            <span className="stage-index">{index + 1}</span>
            <Icon size={16} aria-hidden="true" />
            <span>{step.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function RoleSearchRail({
  query,
  roles,
  selectedRole,
  loading,
  error,
  onQuery,
  onSelect,
}: {
  query: string;
  roles: RoleSummary[];
  selectedRole: RoleSummary | null;
  loading: boolean;
  error: string | null;
  onQuery: (query: string) => void;
  onSelect: (role: RoleSummary) => void;
}) {
  return (
    <aside className="role-rail" aria-label="Role search">
      <div className="brand-lockup">
        <span className="brand-mark"><Sparkles size={18} aria-hidden="true" /></span>
        <div>
          <p>SkillsFuture</p>
          <h1>Pivot Lab</h1>
        </div>
      </div>

      <label className="command-search">
        <Search size={18} aria-hidden="true" />
        <input
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="Search role, sector, or track"
          aria-label="Search role, sector, or track"
        />
      </label>

      <div className="rail-meta">
        <span>{loading ? 'Searching...' : `${roles.length} roles shown`}</span>
        <span>Skills dataset</span>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="role-stack" aria-live="polite">
        {!loading && roles.length === 0 && (
          <div className="mini-empty">
            <Search size={18} aria-hidden="true" />
            <span>No roles match this search.</span>
          </div>
        )}

        {roles.map((role) => (
          <button
            className={selectedRole?.id === role.id ? 'role-option active' : 'role-option'}
            key={role.id}
            onClick={() => onSelect(role)}
          >
            <span className="role-icon"><BriefcaseBusiness size={16} aria-hidden="true" /></span>
            <RoleLabel role={role} />
            <span className="skill-count">{role.skill_count}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}

function PanelState({
  icon,
  title,
  message,
  compact = false,
}: {
  icon: React.ReactNode;
  title: string;
  message: string;
  compact?: boolean;
}) {
  return (
    <div className={compact ? 'panel-state compact' : 'panel-state'}>
      {icon}
      <h3>{title}</h3>
      <p>{message}</p>
    </div>
  );
}

function SkillPills({ skills, tone }: { skills: string[]; tone: 'shared' | 'missing' }) {
  if (skills.length === 0) {
    return <p className="empty-copy">No skills in this group.</p>;
  }

  return (
    <div className="pill-list">
      {skills.map((skill) => (
        <span className={`skill-pill ${tone}`} key={skill}>
          {skill}
        </span>
      ))}
    </div>
  );
}

function SkillChecklist({
  skills,
  selectedSkillTitles,
  onToggleSkill,
}: {
  skills: Skill[];
  selectedSkillTitles: Set<string>;
  onToggleSkill: (title: string) => void;
}) {
  const [skillQuery, setSkillQuery] = React.useState('');
  const [filter, setFilter] = React.useState<'all' | 'selected' | 'unchecked'>('all');
  const query = normaliseSkill(skillQuery);

  const filteredSkills = skills.filter((skill) => {
    const isSelected = selectedSkillTitles.has(skill.title);
    if (filter === 'selected' && !isSelected) return false;
    if (filter === 'unchecked' && isSelected) return false;
    return !query || normaliseSkill(skill.title).includes(query);
  });

  return (
    <div className="skill-workbench">
      <div className="skill-toolbar">
        <label className="inline-search">
          <Search size={16} aria-hidden="true" />
          <input
            value={skillQuery}
            onChange={(event) => setSkillQuery(event.target.value)}
            placeholder="Filter skills"
            aria-label="Filter skills"
          />
        </label>
        <div className="segmented-control" aria-label="Skill filter">
          {(['all', 'selected', 'unchecked'] as const).map((option) => (
            <button
              className={filter === option ? 'active' : ''}
              type="button"
              key={option}
              onClick={() => setFilter(option)}
            >
              {option === 'all' ? 'All' : option === 'selected' ? 'Selected' : 'Unchecked'}
            </button>
          ))}
        </div>
      </div>

      <div className="skill-checklist">
        {filteredSkills.map((skill) => (
          <label className={selectedSkillTitles.has(skill.title) ? 'skill-check selected' : 'skill-check'} key={skill.title}>
            <input
              type="checkbox"
              checked={selectedSkillTitles.has(skill.title)}
              onChange={() => onToggleSkill(skill.title)}
            />
            <span>{skill.title}</span>
            {skill.proficiency_level && <small>Level {skill.proficiency_level}</small>}
          </label>
        ))}
      </div>
    </div>
  );
}

function AssessmentPanel({
  role,
  selectedSkillTitles,
  customSkills,
  customSkillInput,
  onToggleSkill,
  onSelectAll,
  onClearAll,
  onCustomSkillInput,
  onAddCustomSkill,
  onRemoveCustomSkill,
  onRunAssessment,
  loading,
}: {
  role: RoleDetail;
  selectedSkillTitles: Set<string>;
  customSkills: string[];
  customSkillInput: string;
  onToggleSkill: (title: string) => void;
  onSelectAll: () => void;
  onClearAll: () => void;
  onCustomSkillInput: (value: string) => void;
  onAddCustomSkill: (event: React.FormEvent<HTMLFormElement>) => void;
  onRemoveCustomSkill: (title: string) => void;
  onRunAssessment: () => void;
  loading: boolean;
}) {
  const assessedCount = selectedSkillTitles.size + customSkills.length;
  const selectedPercent = role.skills.length === 0
    ? 0
    : Math.round((selectedSkillTitles.size / role.skills.length) * 100);

  return (
    <section className="assessment-panel" aria-label="Self assessment">
      <div className="section-head">
        <div>
          <p className="eyebrow">Self assessment</p>
          <h2>Build your real skill profile</h2>
        </div>
        <div className="assessment-meter" aria-label={`${assessedCount} assessed skills`}>
          <strong>{assessedCount}</strong>
          <span>assessed skills</span>
        </div>
      </div>

      <div className="profile-strip">
        <div>
          <span>Role skills confirmed</span>
          <strong>{selectedPercent}%</strong>
        </div>
        <div>
          <span>Extra skills added</span>
          <strong>{customSkills.length}</strong>
        </div>
        <div>
          <span>Recommendation basis</span>
          <strong>Personalized</strong>
        </div>
      </div>

      <div className="assessment-actions">
        <button type="button" onClick={onSelectAll}>
          <CheckCircle2 size={16} aria-hidden="true" />
          Select all role skills
        </button>
        <button type="button" onClick={onClearAll}>
          <RotateCcw size={16} aria-hidden="true" />
          Clear role skills
        </button>
      </div>

      <SkillChecklist
        skills={role.skills}
        selectedSkillTitles={selectedSkillTitles}
        onToggleSkill={onToggleSkill}
      />

      <form className="custom-skill-form" onSubmit={onAddCustomSkill}>
        <label>
          <span>Extra skills</span>
          <input
            value={customSkillInput}
            onChange={(event) => onCustomSkillInput(event.target.value)}
            placeholder="Add skill not listed for this role"
          />
        </label>
        <button type="submit" aria-label="Add extra skill">
          <Plus size={18} aria-hidden="true" />
        </button>
      </form>

      {customSkills.length > 0 && (
        <div className="custom-skill-list">
          {customSkills.map((skill) => (
            <button type="button" key={skill} onClick={() => onRemoveCustomSkill(skill)}>
              <span>{skill}</span>
              <XCircle size={14} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}

      <button
        className="primary-action"
        type="button"
        onClick={onRunAssessment}
        disabled={assessedCount === 0 || loading}
      >
        <Sparkles size={18} aria-hidden="true" />
        {loading ? 'Comparing skills...' : 'Generate my pivot map'}
      </button>
    </section>
  );
}

function MissingSkills({ recommendation }: { recommendation: Recommendation }) {
  const [showAll, setShowAll] = React.useState(false);
  const prioritySkills = recommendation.priority_missing_skills;
  const otherSkills = recommendation.other_missing_skills;

  if (recommendation.missing_skill_count === 0) {
    return <p className="empty-copy">No missing skills for this target role.</p>;
  }

  return (
    <div className="missing-priority">
      {prioritySkills.length > 0 && (
        <div className="learn-first">
          <p className="learn-first-title">Learn these first</p>
          <div className="priority-list">
            {prioritySkills.map((skill) => (
              <div className="priority-skill" key={skill.title}>
                <div>
                  <strong>{skill.title}</strong>
                  <p>{skill.reason}</p>
                </div>
                <span>{skill.frequency} {skill.frequency === 1 ? 'role' : 'roles'}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {otherSkills.length > 0 && (
        <>
          <button
            className="show-missing-button"
            type="button"
            aria-expanded={showAll}
            onClick={() => setShowAll((current) => !current)}
          >
            {showAll ? <ChevronDown size={18} aria-hidden="true" /> : <ChevronRight size={18} aria-hidden="true" />}
            <span>{showAll ? 'Hide remaining skills' : `Show all missing skills (${otherSkills.length})`}</span>
          </button>

          {showAll && (
            <div className="other-missing-skills">
              <SkillPills skills={otherSkills} tone="missing" />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function RecommendationCard({ recommendation }: { recommendation: Recommendation }) {
  const tooltipText = `${recommendation.shared_skill_count} of ${recommendation.role.skill_count} skills this role needs, you already have.`;

  return (
    <article className="recommendation-card">
      <div className="recommendation-topline">
        <div className="role-card-title">
          <span className="role-path">{recommendation.role.sector} / {recommendation.role.track}</span>
          <h3>{recommendation.role.title}</h3>
        </div>
        <div className="match-column">
          <div className="match-score" tabIndex={0} aria-label={`Transfer match. ${tooltipText}`}>
            <span className="match-label">Transfer match</span>
            <strong>{recommendation.match_percent}%</strong>
            <span className="match-basis">{recommendation.shared_skill_count} of {recommendation.role.skill_count} skills</span>
            <span className="score-tooltip" role="tooltip">{tooltipText}</span>
          </div>
          {recommendation.live_demand && (
            <div className="live-demand-badge" title={`Fetched ${recommendation.live_demand.fetched_at}`}>
              <span>🔵 {recommendation.live_demand.openings} live openings in SG</span>
              <small>Demand validated against live job postings.</small>
            </div>
          )}
        </div>
      </div>

      <div className="fit-bar" aria-hidden="true">
        <span style={{ width: `${recommendation.match_percent}%` }} />
      </div>

      <div className="reason-grid">
        <section className="reason-block" aria-label="Skills you can carry over">
          <div className="reason-title shared-title">
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>Carry over</span>
            <strong>{recommendation.shared_skill_count}</strong>
          </div>
          <SkillPills skills={recommendation.shared_skills} tone="shared" />
        </section>

        <ArrowRight className="pivot-arrow" size={22} aria-hidden="true" />

        <section className="reason-block" aria-label="Skills to build">
          <div className="reason-title missing-title">
            <Target size={18} aria-hidden="true" />
            <span>Build next</span>
            <strong>{recommendation.missing_skill_count}</strong>
          </div>
          <MissingSkills recommendation={recommendation} />
        </section>
      </div>
    </article>
  );
}

function RecommendationDeck({
  result,
  loading,
  error,
}: {
  result: SelfAssessmentRecommendationResponse | null;
  loading: boolean;
  error: string | null;
}) {
  if (loading) {
    return (
      <PanelState
        compact
        icon={<Search size={34} aria-hidden="true" />}
        title="Finding adjacent roles"
        message="Comparing your assessed skills against target role requirements."
      />
    );
  }

  if (error) {
    return (
      <PanelState
        compact
        icon={<XCircle size={34} aria-hidden="true" />}
        title="Could not load recommendations"
        message={error}
      />
    );
  }

  if (!result) {
    return (
      <PanelState
        compact
        icon={<UserRoundCheck size={34} aria-hidden="true" />}
        title="Assessment ready"
        message="Confirm your real skills, then generate a pivot map from that profile."
      />
    );
  }

  if (result.recommendations.length === 0) {
    return (
      <PanelState
        compact
        icon={<Search size={34} aria-hidden="true" />}
        title="No adjacent roles found"
        message="No other roles share the assessed skills in this dataset."
      />
    );
  }

  return (
    <div className="recommendation-list">
      {result.recommendations.map((recommendation) => (
        <RecommendationCard recommendation={recommendation} key={recommendation.role.id} />
      ))}
    </div>
  );
}

function App() {
  const [query, setQuery] = React.useState('');
  const [roles, setRoles] = React.useState<RoleSummary[]>([]);
  const [selectedRole, setSelectedRole] = React.useState<RoleSummary | null>(null);
  const [sourceRole, setSourceRole] = React.useState<RoleDetail | null>(null);
  const [result, setResult] = React.useState<SelfAssessmentRecommendationResponse | null>(null);
  const [selectedSkillTitles, setSelectedSkillTitles] = React.useState<Set<string>>(new Set());
  const [customSkills, setCustomSkills] = React.useState<string[]>([]);
  const [customSkillInput, setCustomSkillInput] = React.useState('');
  const [loadingRoles, setLoadingRoles] = React.useState(false);
  const [loadingRoleDetail, setLoadingRoleDetail] = React.useState(false);
  const [loadingRecommendations, setLoadingRecommendations] = React.useState(false);
  const [roleSearchError, setRoleSearchError] = React.useState<string | null>(null);
  const [roleDetailError, setRoleDetailError] = React.useState<string | null>(null);
  const [recommendationError, setRecommendationError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const handle = window.setTimeout(() => {
      setLoadingRoles(true);
      api.roles(query)
        .then((nextRoles) => {
          setRoles(nextRoles);
          setRoleSearchError(null);
        })
        .catch(() => setRoleSearchError('Role search is unavailable. Check that the FastAPI server is running.'))
        .finally(() => setLoadingRoles(false));
    }, 160);

    return () => window.clearTimeout(handle);
  }, [query]);

  React.useEffect(() => {
    if (!selectedRole) return;
    setSourceRole(null);
    setResult(null);
    setCustomSkills([]);
    setCustomSkillInput('');
    setSelectedSkillTitles(new Set());
    setRecommendationError(null);
    setRoleDetailError(null);
    setLoadingRoleDetail(true);
    api.role(selectedRole.id)
      .then((role) => {
        setSourceRole(role);
        setSelectedSkillTitles(new Set(role.skills.map((skill) => skill.title)));
      })
      .catch(() => setRoleDetailError('Role profile is unavailable. Check that the FastAPI server is running.'))
      .finally(() => setLoadingRoleDetail(false));
  }, [selectedRole]);

  const resetAssessmentOutput = () => {
    setResult(null);
    setRecommendationError(null);
  };

  const toggleSkill = (title: string) => {
    resetAssessmentOutput();
    setSelectedSkillTitles((current) => {
      const next = new Set(current);
      if (next.has(title)) {
        next.delete(title);
      } else {
        next.add(title);
      }
      return next;
    });
  };

  const addCustomSkill = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = customSkillInput.trim().replace(/\s+/g, ' ');
    if (!title) return;

    const sourceSkillNames = sourceRole?.skills.map((skill) => normaliseSkill(skill.title)) ?? [];
    const normalizedTitle = normaliseSkill(title);
    const alreadyKnown = sourceSkillNames.includes(normalizedTitle)
      || customSkills.some((skill) => normaliseSkill(skill) === normalizedTitle);

    if (!alreadyKnown) {
      resetAssessmentOutput();
      setCustomSkills((current) => [...current, title]);
    }
    setCustomSkillInput('');
  };

  const removeCustomSkill = (title: string) => {
    resetAssessmentOutput();
    setCustomSkills((current) => current.filter((skill) => skill !== title));
  };

  const selectAllSourceSkills = () => {
    if (!sourceRole) return;
    resetAssessmentOutput();
    setSelectedSkillTitles(new Set(sourceRole.skills.map((skill) => skill.title)));
  };

  const clearSourceSkills = () => {
    resetAssessmentOutput();
    setSelectedSkillTitles(new Set());
  };

  const runAssessment = () => {
    if (!sourceRole) return;
    setRecommendationError(null);
    setResult(null);
    setLoadingRecommendations(true);
    api.assessedRecommendations({
      source_role_id: sourceRole.id,
      confirmed_skills: Array.from(selectedSkillTitles),
      custom_skills: customSkills,
    })
      .then(setResult)
      .catch(() => setRecommendationError('Recommendations are unavailable. Check the backend logs.'))
      .finally(() => setLoadingRecommendations(false));
  };

  return (
    <main className="app-shell">
      <RoleSearchRail
        query={query}
        roles={roles}
        selectedRole={selectedRole}
        loading={loadingRoles}
        error={roleSearchError}
        onQuery={setQuery}
        onSelect={setSelectedRole}
      />

      <section className="workspace" aria-label="Career pivot workspace">
        <div className="workspace-header">
          <div>
            <p className="eyebrow">Career intelligence cockpit</p>
            <h2>Turn a role profile into a personal pivot map.</h2>
          </div>
          <StageStepper selectedRole={Boolean(selectedRole)} hasResult={Boolean(result)} />
        </div>

        {!selectedRole && (
          <PanelState
            icon={<SlidersHorizontal size={42} aria-hidden="true" />}
            title="Start with a current role"
            message="Search the SkillsFuture framework, choose the closest role, then confirm the skills you actually have."
          />
        )}

        {selectedRole && loadingRoleDetail && (
          <PanelState
            icon={<Search size={40} aria-hidden="true" />}
            title="Loading role profile"
            message="Preparing the SkillsFuture skills for this role."
          />
        )}

        {selectedRole && roleDetailError && !loadingRoleDetail && (
          <PanelState
            icon={<XCircle size={40} aria-hidden="true" />}
            title="Could not load role"
            message={roleDetailError}
          />
        )}

        {sourceRole && !loadingRoleDetail && !roleDetailError && (
          <div className="pivot-workflow">
            <section className="role-brief" aria-label="Selected role summary">
              <div>
                <p className="eyebrow">Selected role</p>
                <h2>{sourceRole.title}</h2>
                <p>{sourceRole.sector} / {sourceRole.track}</p>
              </div>
              <div className="brief-stats">
                <div>
                  <strong>{sourceRole.skill_count}</strong>
                  <span>role skills</span>
                </div>
                <div>
                  <strong>{selectedSkillTitles.size + customSkills.length}</strong>
                  <span>assessed</span>
                </div>
                <div>
                  <strong>{result?.recommendations.length ?? 0}</strong>
                  <span>matches</span>
                </div>
              </div>
              {sourceRole.description && (
                <details className="role-story">
                  <summary>Role context</summary>
                  <p>{sourceRole.description}</p>
                </details>
              )}
            </section>

            <AssessmentPanel
              role={sourceRole}
              selectedSkillTitles={selectedSkillTitles}
              customSkills={customSkills}
              customSkillInput={customSkillInput}
              onToggleSkill={toggleSkill}
              onSelectAll={selectAllSourceSkills}
              onClearAll={clearSourceSkills}
              onCustomSkillInput={setCustomSkillInput}
              onAddCustomSkill={addCustomSkill}
              onRemoveCustomSkill={removeCustomSkill}
              onRunAssessment={runAssessment}
              loading={loadingRecommendations}
            />

            <section className="results-section" aria-label="Adjacent roles">
              <div className="section-head">
                <div>
                  <p className="eyebrow">Adjacent roles</p>
                  <h2>Easiest pivots first</h2>
                </div>
                <div className="results-tools">
                  <span><TrendingUp size={15} aria-hidden="true" /> Sorted by transfer match</span>
                  <span><Filter size={15} aria-hidden="true" /> Explainable gaps</span>
                </div>
              </div>
              <RecommendationDeck
                result={result}
                loading={loadingRecommendations}
                error={recommendationError}
              />
            </section>
          </div>
        )}
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
