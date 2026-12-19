import json
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch
import engine

class EngineTests(unittest.TestCase):
    def setUp(self):
        self.s=engine.defaults()
        self.cfg=self.s["agents"]
    def test_rank_and_mentions(self):
        self.assertEqual(engine.route("Go",["Muse","Claude","ChatGPT"],self.cfg),["ChatGPT","Claude","Muse"])
        self.assertEqual(engine.route("@muse please",["Muse","Claude"],self.cfg),["Muse"])
        with self.assertRaises(ValueError):engine.route("@Grok",["Muse"],self.cfg)
    def test_state_and_recovery(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"agent_studio_state.json"
            engine.save_state(p,self.s)
            self.s["projects"]["Genesis HQ"]["phase"]=3
            engine.save_state(p,self.s)
            self.assertEqual(engine.load_state(p)[0]["projects"]["Genesis HQ"]["phase"],3)
            p.write_text("{")
            recovered,warning=engine.load_state(p)
            self.assertEqual(recovered["projects"]["Genesis HQ"]["phase"],0)
            self.assertTrue(warning)
            self.assertTrue(list(Path(d).glob("*.corrupt-*.json")))
    def test_payloads(self):
        for n in engine.ROSTER:
            url,headers,body=engine.request_payload(n,self.cfg[n],"system","prompt","fake",100)
            self.assertTrue(url.startswith("https://"))
            self.assertNotIn("fake",url)
            self.assertNotIn("fake",json.dumps(body))
        bad=dict(self.cfg["Muse"],endpoint="https://example.com/steal")
        with self.assertRaises(ValueError):engine.endpoint_for("Muse",bad)
    def test_parsers(self):
        data={"choices":[{"message":{"content":"hi"}}],"usage":{"total_tokens":10}}
        self.assertEqual(engine.parse_reply("Muse",data),("hi",10))
        self.assertEqual(engine.parse_reply("Claude",{"content":[{"type":"text","text":"hi"}],"usage":{"input_tokens":4,"output_tokens":5}}),("hi",9))
        self.assertEqual(engine.parse_reply("Gemini",{"candidates":[{"content":{"parts":[{"text":"hi"}]}}],"usageMetadata":{"totalTokenCount":8}}),("hi",8))
    def test_ranked_context_and_demo(self):
        results=[]
        h=[engine.message("CEO","Directive","ceo")]
        with patch("engine.live_reply",return_value=("Live test",100,False)) as call:
            engine.run_round("HQ","Design","",h,["ChatGPT","Claude"],self.cfg,{"ChatGPT":"a","Claude":"b"},True,threading.Event(),lambda *a:results.append(a))
            self.assertIn("Live test",call.call_args_list[1].args[3])
        self.assertEqual(len(results),2)
        results=[]
        with patch("engine.requests.post") as post:
            engine.run_round("HQ","Design","",h,["Muse"],self.cfg,{},False,threading.Event(),lambda *a:results.append(a))
            post.assert_not_called()
        self.assertEqual(results[0][0]["kind"],"demo")
        self.assertEqual(results[0][1],0)
    def test_budget_and_failure(self):
        with patch("engine.requests.post") as post:
            with self.assertRaises(engine.ProviderError):
                engine.live_reply("Muse",dict(self.cfg["Muse"],budget=100),"system","prompt","key")
            post.assert_not_called()
        results=[]
        with patch("engine.live_reply",side_effect=engine.ProviderError("rate limited")) as call:
            engine.run_round("HQ","Design","",[],["ChatGPT","Claude"],self.cfg,{"ChatGPT":"a","Claude":"b"},True,threading.Event(),lambda *a:results.append(a))
            self.assertEqual(call.call_count,1)
            self.assertEqual(results[0][0]["kind"],"error")
    def test_current_directive_survives_context_limit(self):
        history=[engine.message("CEO","[CEO DIRECTIVE] Do not forget the goal","directive"),
                 engine.message("ChatGPT","x"*100000,"live")]
        _,prompt=engine.context("Claude",self.cfg["Claude"],"HQ","Design","",history)
        self.assertIn("[CEO DIRECTIVE] Do not forget the goal",prompt)
        self.assertIn("[truncated]",prompt)
        self.assertLess(len(prompt.encode("utf-8")),engine.MAX_CONTEXT_BYTES+200)
    def test_six_seats_and_specialist_priority(self):
        cfg=self.cfg
        cfg["Sixth"]=engine.new_agent(6,True)
        engine.check_seat("Sixth",cfg["Sixth"],cfg)
        with self.assertRaises(ValueError):
            engine.check_seat("Seventh",engine.new_agent(6,True),cfg)
        cfg["Researcher"]=engine.new_agent(1,False)
        cfg["Builder"]=engine.new_agent(2,False)
        self.assertEqual(engine.route("Go",["Researcher","Sixth","Claude","Builder"],cfg),
                         ["Claude","Sixth","Researcher","Builder"])
        self.assertEqual(engine.route("@researcher only",["Claude","Researcher"],cfg),["Researcher"])
        self.assertEqual(engine.route("@Builder",["Researcher","Builder"],cfg),["Builder"])
        with self.assertRaises(ValueError):engine.validate_agent_name("researcher",cfg)
        with self.assertRaises(ValueError):engine.validate_agent_name("CEO",cfg)
    def test_custom_agent_persistence_and_protocols(self):
        agent=engine.new_agent()
        agent.update(role="Asset reviewer",endpoint="https://api.example.com/v1/chat/completions",
                     model="custom-model",custom_endpoint=True,protocol="openai")
        self.s["agents"]["AssetQA"]=agent
        self.s["projects"]["Genesis HQ"]["agents"]=["AssetQA"]
        self.s["teams"]["Art Team"]=["AssetQA"]
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"state.json"
            engine.save_state(p,self.s)
            state,_=engine.load_state(p)
            self.assertEqual(state["agents"]["AssetQA"]["role"],"Asset reviewer")
            self.assertEqual(state["projects"]["Genesis HQ"]["agents"],["AssetQA"])
            self.assertEqual(state["teams"]["Art Team"],["AssetQA"])
        for protocol in engine.PROTOCOLS.values():
            c=dict(agent,protocol=protocol)
            url,headers,body=engine.request_payload("AssetQA",c,"role","prompt","key",128)
            if protocol=="anthropic":
                self.assertEqual(headers["x-api-key"],"key")
                self.assertEqual(engine.parse_reply("AssetQA",{"content":[{"type":"text","text":"ok"}]},c)[0],"ok")
            elif protocol=="gemini":
                self.assertEqual(headers["x-goog-api-key"],"key")
                self.assertIn("contents",body)
            else:
                self.assertEqual(headers["Authorization"],"Bearer key")
                self.assertIn("max_tokens" if protocol=="openai" else "max_completion_tokens",body)
        with self.assertRaises(ValueError):
            engine.endpoint_for("AssetQA",dict(agent,custom_endpoint=False))
        with self.assertRaises(ValueError):
            engine.endpoint_for("AssetQA",dict(agent,endpoint="http://api.example.com/v1"))
    def test_custom_demo_uses_role(self):
        results=[]
        cfg={"Builder":dict(engine.new_agent(),role="Construction lead")}
        engine.run_round("HQ","Design","",[],["Builder"],cfg,{},False,threading.Event(),lambda *a:results.append(a))
        self.assertIn("Construction lead",results[0][0]["text"])
    def test_cancel(self):
        stop=threading.Event(); stop.set();results=[]
        engine.run_round("HQ","Design","",[],["Muse"],self.cfg,{},False,stop,lambda *a:results.append(a))
        self.assertEqual(results,[])

if __name__=="__main__":unittest.main()
