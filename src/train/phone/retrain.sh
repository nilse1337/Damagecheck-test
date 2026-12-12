#!/bin/bash
# One command to retrain mscwp (the phone value-cell model) from every photo we have, as the debug routine should:
#   bash src/train/phone/retrain.sh <damagecheck-debug clone> [iterations]
# Needs: the site built in /home/claude/acc-sim (build.py), node + playwright, and lstmtraining (installed here if missing).
# Training material lives in the private debug repo: train/photos/ (Niels's phone photos), train/eng_best.traineddata
# (tessdata_best eng, the start model), and every reports/<id>/photo-N.jpg (copied by test/debug_photos.sh).
# Ground truth per character + the held-out split: common.py (add new characters there first).
# Result: /home/claude/tr/td_new/mscwp.traineddata and the held-out score of the old and the new model. It does NOT ship:
# copy it to ocr/mscwp.traineddata only when the new score is higher AND the MOBILE photo eval does not get worse.
set -e
DBG=${1:?damagecheck-debug clone}; IT=${2:-4000}; HERE=$(cd "$(dirname "$0")" && pwd); SITE=/home/claude/acc-sim; TR=/home/claude/tr
export OMP_THREAD_LIMIT=1
S=""; sudo -n true 2>/dev/null && S=sudo
command -v lstmtraining >/dev/null || { $S apt-get update -qq && $S apt-get install -y -qq tesseract-ocr >/dev/null; }
command -v lstmtraining >/dev/null || { echo "lstmtraining missing (apt install tesseract-ocr)"; exit 1; }
mkdir -p $TR/scripts $SITE/ph && cp $HERE/*.py $HERE/*.sh $TR/scripts/
[ -f $TR/eng_best.traineddata ] || cp $DBG/train/eng_best.traineddata $TR/
[ -f $TR/eng_best.lstm ] || combine_tessdata -e $TR/eng_best.traineddata $TR/eng_best.lstm >/dev/null
cp $DBG/train/photos/* $SITE/ph/ && bash $HERE/../../test/debug_photos.sh $DBG $SITE
# 1) every cell the site's phone reader gives Tesseract, with its field
rm -rf $TR/cells && mkdir -p $TR/cells && (cd /tmp && node $HERE/dump_cells.js | tail -1)
# 2) the model now, on the held-out cells
mkdir -p $TR/td_cur && cp $SITE/ocr/mscwp.traineddata $TR/td_cur/ && python3 $TR/scripts/evalcells.py $TR/td_cur mscwp test | head -1 | tee $TR/score_old.txt
# 3) real + synthetic training cells → lstmf
cd $TR && rm -rf gt_r gt_s && python3 scripts/mkreal.py $TR/gt_r && SYNTH_OUT=$TR/gt_s python3 scripts/synth.py 4000 7 | tail -1
python3 scripts/mklstmf.py gt_r lr && python3 scripts/mklstmf.py gt_s ls && cat lr.train ls.train | shuf --random-source=<(yes) > l.train && cat lr.eval ls.eval > l.eval
# 4) fine-tune from tessdata_best eng, then the small int model
rm -rf out_new && mkdir out_new && lstmtraining --continue_from eng_best.lstm --traineddata eng_best.traineddata --model_output out_new/p \
  --train_listfile l.train --eval_listfile l.eval --max_iterations $IT > train_new.log 2>&1
mkdir -p td_new && lstmtraining --stop_training --continue_from out_new/p_checkpoint --traineddata eng_best.traineddata --convert_to_int --model_output td_new/mscwp.traineddata >/dev/null 2>&1
rm -rf /tmp/mkp && mkdir -p /tmp/mkp && combine_tessdata -u td_new/mscwp.traineddata /tmp/mkp/mscwp. >/dev/null 2>&1 && rm -f /tmp/mkp/mscwp.lstm-word-dawg /tmp/mkp/mscwp.traineddata && combine_tessdata /tmp/mkp/mscwp. >/dev/null 2>&1 && cp /tmp/mkp/mscwp.traineddata td_new/mscwp.traineddata
python3 scripts/evalcells.py td_new mscwp test | head -1 | tee score_new.txt
echo "old: $(cat score_old.txt)"; echo "new: $(cat score_new.txt)"; ls -la td_new/mscwp.traineddata
