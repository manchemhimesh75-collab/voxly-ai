import os
from dotenv import load_dotenv
from elevenlabs.client import ElevenLabs

load_dotenv()

def get_elevenlabs_signed_url():
    api_key = os.getenv("ELEVENLABS_API_KEY")
    agent_id = os.getenv("ELEVENLABS_AGENT_ID")

    if not api_key or not agent_id:
        raise RuntimeError("ElevenLabs credentials are missing")

    client = ElevenLabs(api_key=api_key)

    response = client.conversational_ai.conversations.get_signed_url(
        agent_id=agent_id
    )

    return response.signed_url