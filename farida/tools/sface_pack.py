#!/usr/bin/env python3
"""Pack OpenCV Zoo's SFace (face_recognition_sface_2021dec.onnx, Apache-2.0) small for Farida's APK.

The float model is 38.7 MB, almost all of it float32 weights. Here every big weight is stored as int8 with one float
scale per block of 256 values (per output channel for the convs), and rebuilt in the graph as
Reshape(Mul(Cast(int8), scale)). ONNX Runtime folds those constant nodes once when the session loads, so inference
runs the original float graph at float speed (the zoo's own int8 model runs QLinear ops that are ~4x slower in
onnxruntime-web's wasm). The initializers are also taken out of the graph inputs (else ORT can't fold them).
Result: ~10 MB, embeddings within cosine ≥ 0.999 of the float model (checked by farida/tests/faces_test.js).

  python3 farida/tools/sface_pack.py face_recognition_sface_2021dec.onnx farida/app/src/main/assets/vendor/sface.onnx
Needs: pip install onnx numpy
"""
import sys
import numpy as np
import onnx
from onnx import helper, numpy_helper, TensorProto

BLOCK = 256


def pack(src, dst):
    m = onnx.load(src)
    g = m.graph
    names = {i.name for i in g.initializer}
    keep_inputs = [i for i in g.input if i.name not in names]
    del g.input[:]
    g.input.extend(keep_inputs)
    new_inits, new_nodes = [], []
    for init in g.initializer:
        a = numpy_helper.to_array(init)
        if a.dtype != np.float32 or a.size <= 4096:
            new_inits.append(init)
            continue
        out = a.shape[0]
        per = a.size // out
        blk = BLOCK if per % BLOCK == 0 else per          # a conv's whole output channel when it doesn't divide
        w = a.reshape(out, per // blk, blk).astype(np.float64)
        scale = np.abs(w).max(axis=2, keepdims=True) / 127.0
        scale[scale == 0] = 1.0
        q = np.clip(np.round(w / scale), -127, 127).astype(np.int8)
        n = init.name
        new_inits.append(numpy_helper.from_array(q, n + "_q8"))
        new_inits.append(numpy_helper.from_array(scale.astype(np.float32), n + "_scale"))
        new_inits.append(numpy_helper.from_array(np.array(a.shape, dtype=np.int64), n + "_shape"))
        new_nodes += [
            helper.make_node("Cast", [n + "_q8"], [n + "_f"], to=TensorProto.FLOAT, name=n + "_cast"),
            helper.make_node("Mul", [n + "_f", n + "_scale"], [n + "_m"], name=n + "_mul"),
            helper.make_node("Reshape", [n + "_m", n + "_shape"], [n], name=n + "_reshape"),
        ]
    del g.initializer[:]
    g.initializer.extend(new_inits)
    nodes = list(g.node)
    del g.node[:]
    g.node.extend(new_nodes + nodes)
    m.doc_string = ("SFace (OpenCV Zoo face_recognition_sface_2021dec, Apache-2.0), weights stored int8 per block of "
                    "%d with float scales, dequantized by the graph at load (farida/tools/sface_pack.py)" % BLOCK)
    onnx.checker.check_model(m)
    onnx.save(m, dst)


if __name__ == "__main__":
    pack(sys.argv[1], sys.argv[2])
