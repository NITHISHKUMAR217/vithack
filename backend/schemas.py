from typing import Literal
from pydantic import BaseModel, Field, model_validator

BUILDINGS = ['Town Hall','Eagle Artillery','Inferno Tower','X-Bow','Air Defense','Wizard Tower','Archer Tower','Cannon','Wall','Other Defense']
TROOPS = ['Barbarian','Archer','Giant','Goblin','Wall Breaker','Balloon','Wizard','Healer','Dragon','P.E.K.K.A','Baby Dragon','Miner','Electro Dragon','Yeti','Hog Rider','Valkyrie','Golem','Witch','Lava Hound','Bowler']
SPELLS = ['Lightning','Healing','Rage','Jump','Freeze','Poison','Earthquake','Haste','Clone','Invisibility']

class Building(BaseModel):
    id: str = Field(min_length=1, max_length=80)
    label: str = Field(max_length=50)
    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)
    width: float = Field(default=.045, gt=0, le=1)
    height: float = Field(default=.06, gt=0, le=1)
    confidence: float | None = Field(default=None, ge=0, le=1)
    source: Literal['manual','model'] = 'manual'

    @model_validator(mode='after')
    def supported(self):
        if self.label not in BUILDINGS:
            raise ValueError('Unsupported building class')
        return self

class ArmyUnit(BaseModel):
    name: str = Field(max_length=50)
    quantity: int = Field(ge=1, le=500)

class Context(BaseModel):
    analysis_id: str | None = None
    buildings: list[Building] = Field(default_factory=list, max_length=300)
    army: list[ArmyUnit] = Field(default_factory=list, max_length=50)
    spells: list[ArmyUnit] = Field(default_factory=list, max_length=30)
    destruction: float | None = Field(default=None, ge=0, le=100)
    timer_seconds: int | None = Field(default=None, ge=0, le=7200)
    heroes_ready: bool = False
    army_confirmed: bool = False
    spells_confirmed: bool = False
    cc_confirmed: bool = False
    target_confirmed: bool = False
    cc_capacity: int = Field(default=0, ge=0, le=100)
    walls_reviewed: bool = False
    heroes: dict[str,int] = Field(default_factory=dict)
    @model_validator(mode='after')
    def units_supported(self):
        if any(t.name not in TROOPS for t in self.army) or any(s.name not in SPELLS for s in self.spells):
            raise ValueError('Select a supported, user-confirmed troop or spell')
        if len({t.name for t in self.army}) != len(self.army) or len({s.name for s in self.spells}) != len(self.spells):
            raise ValueError('Duplicate units are not supported')
        return self

class AgentResult(BaseModel):
    agent: str
    status: Literal['ready','needs_input','advisory']
    confidence: float = Field(ge=0,le=1)
    evidence: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    data: dict = Field(default_factory=dict)

class Village(BaseModel):
    town_hall: int = Field(default=1,ge=1,le=30)
    laboratory: int = Field(default=0,ge=0,le=30)
    builders_free: int = Field(default=0,ge=0,le=8)
    gold: int = Field(default=0,ge=0)
    elixir: int = Field(default=0,ge=0)
    dark_elixir: int = Field(default=0,ge=0)
    heroes: dict[str,int] = Field(default_factory=dict)
    buildings: dict[str,int] = Field(default_factory=dict)
    current_upgrades: list[str] = Field(default_factory=list,max_length=30)

class Battle(BaseModel):
    target: str = Field(min_length=1,max_length=100)
    strategy: str = Field(min_length=1,max_length=100)
    destruction: float = Field(ge=0,le=100)
    stars: int | None = Field(default=None,ge=0,le=3)
    notes: str = Field(default='',max_length=2000)
    analysis_id: str | None = None
