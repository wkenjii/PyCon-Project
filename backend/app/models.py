from pydantic import BaseModel, Field


class Skill(BaseModel):
    title: str
    type: str | None = None
    proficiency_level: str | None = None
    code: str | None = None


class RoleSummary(BaseModel):
    id: str
    title: str
    sector: str
    track: str
    skill_count: int


class RoleDetail(RoleSummary):
    description: str | None = None
    performance_expectation: str | None = None
    skills: list[Skill]


class PriorityMissingSkill(BaseModel):
    title: str
    frequency: int
    reason: str


class LiveDemand(BaseModel):
    openings: int
    fetched_at: str


class Recommendation(BaseModel):
    role: RoleSummary
    score: float = Field(ge=0, le=1)
    match_percent: int = Field(ge=0, le=100)
    shared_skill_count: int
    missing_skill_count: int
    shared_skills: list[str]
    missing_skills: list[str]
    priority_missing_skills: list[PriorityMissingSkill]
    other_missing_skills: list[str]
    live_demand: LiveDemand | None = None


class RecommendationResponse(BaseModel):
    source_role: RoleDetail
    recommendations: list[Recommendation]


class SelfAssessmentRequest(BaseModel):
    source_role_id: str
    confirmed_skills: list[str] = Field(default_factory=list)
    custom_skills: list[str] = Field(default_factory=list)


class AssessmentSummary(BaseModel):
    confirmed_skills: list[str]
    custom_skills: list[str]
    assessed_skill_count: int
    source_role_skill_count: int


class SelfAssessmentRecommendationResponse(RecommendationResponse):
    assessment: AssessmentSummary
