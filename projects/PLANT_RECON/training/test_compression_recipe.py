#!/usr/bin/env python3
"""Recipe matching and precedence tests for Plant Recon compression.

Run: python3 training/test_compression_recipe.py
Quantizer integration checks run when ai-edge-quantizer is installed.
"""
from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import compression_benchmark as cb  # noqa: E402


FC1 = (
    "__main__.SpeciesNet/dinov2.layers.block.NestedTensorBlock_0/"
    "dinov2.layers.mlp.Mlp_mlp/torch.nn.modules.linear.Linear_fc1;1"
)


class CompressionRecipeTest(unittest.TestCase):
    def test_quantizer_scope_appends_trailing_semicolon(self):
        self.assertEqual(FC1 + ";", cb.op_scope_from_output_name(FC1))
        self.assertEqual(FC1 + ";", cb.op_scope_from_output_name(FC1 + ";"))

    def test_legacy_output_name_regex_misses_quantizer_scope(self):
        import re
        legacy = "^(?:" + re.escape(FC1) + ")$"
        scope = cb.op_scope_from_output_name(FC1)
        self.assertIsNone(re.search(legacy, scope))
        self.assertIsNotNone(re.search(cb.scope_regex([FC1]), scope))

    def test_mlp_and_classifier_classification(self):
        mlp = {"output_name": "mlp", "weight": {"name": "w", "shape": [1536, 384]}}
        head = {"output_name": "logits", "weight": {"name": "head", "shape": [5015, 768]}}
        attn = {"output_name": "attn_qkv", "weight": {"name": "attn", "shape": [384, 384]}}
        self.assertEqual("mlp", cb.classify_fc(mlp))
        self.assertEqual("classifier", cb.classify_fc(head))
        self.assertEqual("attention", cb.classify_fc(attn))
        late = {"output_name": "NestedTensorBlock_7/Linear_fc2", "weight": {"name": "w", "shape": [384, 1536]}}
        self.assertEqual(7, cb.block_index(late))
        self.assertTrue(cb.is_mlp_fc2(late))


@unittest.skipUnless(
    __import__("importlib").util.find_spec("ai_edge_quantizer") is not None,
    "ai-edge-quantizer is required for recipe precedence checks",
)
class QuantizerPrecedenceTest(unittest.TestCase):
    def _fp16(self, manager):
        from ai_edge_quantizer.recipe import AlgorithmName, qtyping
        manager.add_quantization_config(
            regex=".*",
            operation_name=qtyping.TFLOperationName.ALL_SUPPORTED,
            op_config=qtyping.OpQuantizationConfig(
                weight_tensor_config=qtyping.TensorQuantizationConfig(
                    num_bits=16, dtype=qtyping.TensorDataType.FLOAT
                ),
                compute_precision=qtyping.ComputePrecision.FLOAT,
            ),
            algorithm_key=AlgorithmName.FLOAT_CASTING,
        )

    def test_later_int8_overrides_fp16_when_scope_matches(self):
        from ai_edge_quantizer.recipe_manager import RecipeManager
        from ai_edge_quantizer.recipe import AlgorithmName, qtyping
        scope = cb.op_scope_from_output_name(FC1)
        manager = RecipeManager()
        self._fp16(manager)
        manager.add_weight_only_config(
            regex=cb.scope_regex([FC1]),
            operation_name=qtyping.TFLOperationName.FULLY_CONNECTED,
            num_bits=8,
        )
        algorithm, config = manager.get_quantization_configs(
            qtyping.TFLOperationName.FULLY_CONNECTED, scope
        )
        self.assertEqual(AlgorithmName.MIN_MAX_UNIFORM_QUANT, algorithm)
        self.assertEqual(8, config.weight_tensor_config.num_bits)

    def test_later_fp16_default_overwrites_earlier_int8(self):
        from ai_edge_quantizer.recipe_manager import RecipeManager
        from ai_edge_quantizer.recipe import AlgorithmName, qtyping
        scope = cb.op_scope_from_output_name(FC1)
        manager = RecipeManager()
        manager.add_weight_only_config(
            regex=cb.scope_regex([FC1]),
            operation_name=qtyping.TFLOperationName.FULLY_CONNECTED,
            num_bits=8,
        )
        self._fp16(manager)
        algorithm, config = manager.get_quantization_configs(
            qtyping.TFLOperationName.FULLY_CONNECTED, scope
        )
        self.assertEqual(AlgorithmName.FLOAT_CASTING, algorithm)
        self.assertEqual(16, config.weight_tensor_config.num_bits)

    def test_legacy_regex_leaves_selected_scope_in_fp16(self):
        import re
        from ai_edge_quantizer.recipe_manager import RecipeManager
        from ai_edge_quantizer.recipe import AlgorithmName, qtyping
        scope = cb.op_scope_from_output_name(FC1)
        manager = RecipeManager()
        self._fp16(manager)
        manager.add_weight_only_config(
            regex="^(?:" + re.escape(FC1) + ")$",
            operation_name=qtyping.TFLOperationName.FULLY_CONNECTED,
            num_bits=8,
        )
        algorithm, config = manager.get_quantization_configs(
            qtyping.TFLOperationName.FULLY_CONNECTED, scope
        )
        self.assertEqual(AlgorithmName.FLOAT_CASTING, algorithm)
        self.assertEqual(16, config.weight_tensor_config.num_bits)


@unittest.skipUnless(
    __import__("importlib").util.find_spec("tensorflow") is not None
    and __import__("importlib").util.find_spec("ai_edge_quantizer") is not None,
    "TensorFlow and ai-edge-quantizer are required for tiny-model quantization",
)
class TinyModelQuantizationTest(unittest.TestCase):
    def test_selective_int8_changes_weight_dtype_and_size(self):
        import tensorflow as tf

        inputs = tf.keras.Input(shape=(8,), name="input")
        hidden = tf.keras.layers.Dense(16, name="mlp_fc1")(inputs)
        outputs = tf.keras.layers.Dense(4, name="head")(hidden)
        model = tf.keras.Model(inputs, outputs)
        converter = tf.lite.TFLiteConverter.from_keras_model(model)
        blob = converter.convert()
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            source = Path(tmp) / "source.tflite"
            dest = Path(tmp) / "mixed.tflite"
            source.write_bytes(blob)
            inventory = cb.inspect_model(source)
            self.assertGreaterEqual(len(inventory["fully_connected"]), 2)
            target = inventory["fully_connected"][0]
            recipe_manager_mod = __import__("ai_edge_quantizer.recipe_manager", fromlist=["RecipeManager"])
            qtyping = __import__("ai_edge_quantizer.recipe", fromlist=["qtyping"]).qtyping
            AlgorithmName = __import__("ai_edge_quantizer.recipe", fromlist=["AlgorithmName"]).AlgorithmName
            quantizer = __import__("ai_edge_quantizer.quantizer", fromlist=["Quantizer"])
            manager = recipe_manager_mod.RecipeManager()
            manager.add_quantization_config(
                regex=".*",
                operation_name=qtyping.TFLOperationName.ALL_SUPPORTED,
                op_config=qtyping.OpQuantizationConfig(
                    weight_tensor_config=qtyping.TensorQuantizationConfig(
                        num_bits=16, dtype=qtyping.TensorDataType.FLOAT
                    ),
                    compute_precision=qtyping.ComputePrecision.FLOAT,
                ),
                algorithm_key=AlgorithmName.FLOAT_CASTING,
            )
            fp16 = Path(tmp) / "fp16.tflite"
            q = quantizer.Quantizer(str(source))
            q.load_quantization_recipe(manager.get_quantization_recipe())
            q.quantize().export_model(str(fp16))
            manager.add_weight_only_config(
                regex=cb.scope_regex([target["output_name"]]),
                operation_name=qtyping.TFLOperationName.FULLY_CONNECTED,
                num_bits=8,
            )
            q = quantizer.Quantizer(str(source))
            q.load_quantization_recipe(manager.get_quantization_recipe())
            q.quantize().export_model(str(dest))
            after = cb.inspect_model(dest)
            selected = [
                op for op in after["fully_connected"]
                if op["output_name"] == target["output_name"]
            ]
            self.assertTrue(selected)
            self.assertIn("INT8", selected[0]["weight"]["stored_dtype"])
            mixed_inventory = cb.inspect_model(dest)
            fp16_inventory = cb.inspect_model(fp16)
            self.assertGreater(mixed_inventory["constant_bytes_by_dtype"].get("INT8", 0), 0)
            self.assertLess(mixed_inventory["constant_bytes"], fp16_inventory["constant_bytes"])
            interpreter = __import__("ai_edge_litert.interpreter", fromlist=["Interpreter"]).Interpreter
            it = interpreter(model_path=str(dest), num_threads=1)
            it.allocate_tensors()
            inp = it.get_input_details()[0]
            out = it.get_output_details()[0]
            sample = np.zeros((1, 8), np.float32)
            it.set_tensor(inp["index"], sample)
            it.invoke()
            self.assertTrue(np.isfinite(it.get_tensor(out["index"])).all())


if __name__ == "__main__":
    unittest.main()
