"""checkpoint (.pt) -> ONNX for the page. usage: python3 export.py model.pt out.onnx"""
import sys, os, torch
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from train import Net, H, W
net = Net(); net.load_state_dict(torch.load(sys.argv[1])); net.eval()
torch.onnx.export(net, torch.zeros(1, 1, H, W), sys.argv[2], input_names=["x"], output_names=["y"],
                  dynamic_axes={"x": {0: "b", 3: "w"}, "y": {0: "b", 1: "t"}}, opset_version=17, dynamo=False)
print(os.path.getsize(sys.argv[2]))
