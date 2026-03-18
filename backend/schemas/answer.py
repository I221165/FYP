import sys
import os
from typing import List, Optional
from pydantic import BaseModel

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

class GroundedAnswer(BaseModel):
    answer_text: str
    source_origin: str
    used_private_docs: bool
    used_global_corpus: bool
    not_found_in_user_docs: bool
    supporting_chunk_ids: List[str]
    active_source_name: Optional[str] = None
    confidence: str
