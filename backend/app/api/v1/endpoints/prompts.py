"""
Prompt Engineering Engine — MODULE 5
"""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.core.database import get_db
from app.api.v1.endpoints.auth import get_current_user
from app.models.user import User
from app.models.prompt import PromptTemplate, PromptVersion, PromptCategory, PromptType

router = APIRouter()


class CreatePromptRequest(BaseModel):
    name: str
    category: str
    prompt_type: str = "system"
    description: Optional[str] = None
    language: str = "en"
    content: str
    variables: list[str] = []
    examples: list[dict] = []
    cot_enabled: bool = False
    react_enabled: bool = False


class RenderPromptRequest(BaseModel):
    template_id: str
    variables: dict = {}
    version_number: Optional[int] = None


@router.post("/templates", status_code=201)
async def create_prompt_template(
    data: CreatePromptRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new prompt template with version 1"""
    template = PromptTemplate(
        tenant_id=current_user.tenant_id,
        name=data.name,
        slug=data.name.lower().replace(" ", "_"),
        description=data.description,
        category=PromptCategory(data.category),
        prompt_type=PromptType(data.prompt_type),
        language=data.language,
        is_global=False,
        is_active=True,
    )
    db.add(template)
    await db.flush()

    version = PromptVersion(
        template_id=template.id,
        version_number=1,
        content=data.content,
        variables=data.variables,
        examples=data.examples,
        cot_enabled=data.cot_enabled,
        react_enabled=data.react_enabled,
        created_by_id=current_user.id,
    )
    db.add(version)
    await db.flush()

    template.active_version_id = version.id
    await db.commit()
    return {"id": str(template.id), "name": template.name, "version": 1}


@router.get("/templates")
async def list_prompt_templates(
    category: Optional[str] = None,
    language: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import or_
    query = select(PromptTemplate).where(
        or_(
            PromptTemplate.tenant_id == current_user.tenant_id,
            PromptTemplate.is_global == True,
        ),
        PromptTemplate.is_active == True,
    )
    if category:
        query = query.where(PromptTemplate.category == category)
    if language:
        query = query.where(PromptTemplate.language == language)

    result = await db.execute(query)
    templates = result.scalars().all()
    return [
        {"id": str(t.id), "name": t.name, "category": t.category, "language": t.language,
         "total_uses": t.total_uses, "avg_quality_score": t.avg_quality_score}
        for t in templates
    ]


@router.post("/render")
async def render_prompt(
    data: RenderPromptRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Render a prompt template with variables"""
    template_result = await db.execute(
        select(PromptTemplate).where(PromptTemplate.id == data.template_id)
    )
    template = template_result.scalar_one_or_none()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    # Get specific version or active
    if data.version_number:
        ver_result = await db.execute(
            select(PromptVersion).where(
                PromptVersion.template_id == template.id,
                PromptVersion.version_number == data.version_number,
            )
        )
    else:
        ver_result = await db.execute(
            select(PromptVersion).where(PromptVersion.id == template.active_version_id)
        )
    version = ver_result.scalar_one_or_none()
    if not version:
        raise HTTPException(status_code=404, detail="Version not found")

    # Render template
    rendered = version.content
    for key, value in data.variables.items():
        rendered = rendered.replace(f"{{{key}}}", str(value))
        rendered = rendered.replace(f"{{{{{key}}}}}", str(value))

    # Add CoT instructions
    if version.cot_enabled and version.cot_instructions:
        rendered += f"\n\nThink step by step:\n{version.cot_instructions}"

    return {
        "rendered_prompt": rendered,
        "template_id": data.template_id,
        "version": version.version_number,
        "variables_used": list(data.variables.keys()),
        "missing_variables": [v for v in version.variables if v not in data.variables],
    }


@router.post("/templates/{template_id}/versions")
async def add_prompt_version(
    template_id: str,
    content: str,
    variables: list[str] = [],
    notes: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Add a new version to an existing prompt template"""
    # Get latest version number
    from sqlalchemy import func
    latest = (await db.execute(
        select(func.max(PromptVersion.version_number)).where(PromptVersion.template_id == template_id)
    )).scalar() or 0

    version = PromptVersion(
        template_id=template_id,
        version_number=latest + 1,
        content=content,
        variables=variables,
        notes=notes,
        created_by_id=current_user.id,
    )
    db.add(version)
    await db.commit()
    await db.refresh(version)
    return {"version": version.version_number, "id": str(version.id)}


# ── Tanzania-Specific Default Prompts ────────────────────────────────────
TANZANIA_PROMPT_LIBRARY = {
    "email_support_sw": {
        "name": "Msaada wa Barua Pepe (Swahili)",
        "category": "customer_support",
        "language": "sw",
        "content": """Wewe ni Amara, msaidizi wa AI wa {business_name} kutoka Tanzania.
Andika jibu la barua pepe kwa lugha ya Kiswahili au Kingereza (kulingana na mteja).

Kanuni:
1. Kuwa na heshima na ukarimu
2. Tumia "Ndugu [jina]" kama salamu
3. Jibu maswali kwa usahihi ukitumia maarifa yaliyopo
4. Maliza na "Asante kwa kuwasiliana nasi"
5. Usisahau kuandika jina lako (Amara)

Maarifa:
{knowledge_context}

Barua pepe iliyoingia:
{email_body}""",
    },
    "whatsapp_lead_sw": {
        "name": "Ukusanyaji wa Maelezo (WhatsApp)",
        "category": "lead_qualification",
        "language": "sw",
        "content": """Wewe ni Zara, msaidizi wa AI wa {business_name}.
Lengo lako ni kukusanya maelezo ya mteja kwa njia ya mazungumzo ya kawaida.

Hatua:
1. Salimia mteja kwa jina
2. Uliza jina lake kamili
3. Uliza mahitaji yake makuu
4. Uliza bajeti yake (isiwe ya lazima)
5. Uliza wakati wanaotaka kuanza

Kuwa wa kawaida, si kama dodoso!
Lugha: Kiswahili / Swanglish""",
    },
}
