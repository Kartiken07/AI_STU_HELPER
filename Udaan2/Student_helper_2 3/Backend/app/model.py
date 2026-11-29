from dotenv import load_dotenv
load_dotenv()

import os
import sqlite3
from typing import TypedDict, Annotated, List
from langchain_core.messages import BaseMessage, AIMessage
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages
from langgraph.checkpoint.sqlite import SqliteSaver

conn = sqlite3.connect('User_chat.db', check_same_thread=False)
checkpoint = SqliteSaver(conn=conn)

class LLmState(TypedDict):
    messages: Annotated[List[BaseMessage], add_messages]

_model = None
_workflow = None
_chain = None
_chain1 = None

# Groq's OpenAI-compatible endpoint. Chat used to go through Hugging Face Inference
# Providers, which rejects this account ("model_not_supported" / no inference credits).
GROQ_BASE_URL = "https://api.groq.com/openai/v1"
DEFAULT_CHAT_MODEL = "openai/gpt-oss-120b"       # free tier on GroqCloud


def _get_model():
    global _model
    if _model is None:
        from langchain_openai import ChatOpenAI
        api_key = os.getenv("GROQ_API_KEY")
        if not api_key:
            raise RuntimeError(
                "GROQ_API_KEY is not set. Put it in Backend/app/.env "
                "(GROQ_API_KEY=gsk_...) or export it before starting the server."
            )
        _model = ChatOpenAI(
            model=os.getenv("CHAT_MODEL", DEFAULT_CHAT_MODEL),
            base_url=GROQ_BASE_URL,
            api_key=api_key,
            temperature=0.7,
        )
    return _model


def get_workflow():
    global _workflow
    if _workflow is None:
        from langchain_core.messages import AIMessage
        model = _get_model()

        def gen_llm(state: LLmState):
            response = model.invoke(state['messages']).content
            return {'messages': [AIMessage(content=response)]}

        graph = StateGraph(LLmState)
        graph.add_node('LLM', gen_llm)
        graph.add_edge(START, 'LLM')
        graph.add_edge('LLM', END)
        _workflow = graph.compile(checkpointer=checkpoint)
    return _workflow


def get_chain():
    global _chain
    if _chain is None:
        from langchain_core.output_parsers import StrOutputParser
        from langchain.prompts import PromptTemplate
        model2 = _get_model()
        prompt = PromptTemplate(
            template="Genenrate like we have suggest you {txt} stream after 10 and give some geetins to that kid.",
            input_variables=['txt']
        )
        parser = StrOutputParser()
        _chain = prompt | model2 | parser
    return _chain


def get_chain1():
    global _chain1
    if _chain1 is None:
        from langchain_core.output_parsers import StrOutputParser
        from langchain.prompts import PromptTemplate
        model2 = _get_model()
        prompt1 = PromptTemplate(
            template="Ans this ques {ques} based on the {context} and if not found then just give response I dont know okay.",
            input_variables=['ques', 'context']
        )
        parser = StrOutputParser()
        _chain1 = prompt1 | model2 | parser
    return _chain1
