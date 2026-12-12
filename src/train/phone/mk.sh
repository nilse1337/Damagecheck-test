#!/bin/bash
# checkpoint -> int traineddata "mscwp" in td1/
cd /home/claude/tr && mkdir -p td1
lstmtraining --stop_training --continue_from ${1:-out/p_checkpoint} --traineddata eng_best.traineddata --convert_to_int --model_output td1/mscwp.traineddata >/dev/null 2>&1
ls -la td1/mscwp.traineddata
# no word lists (the cells are numbers and names): 1.5 MB instead of 5 MB
rm -rf /tmp/mkp && mkdir -p /tmp/mkp && combine_tessdata -u td1/mscwp.traineddata /tmp/mkp/mscwp. >/dev/null 2>&1
rm -f /tmp/mkp/mscwp.lstm-word-dawg /tmp/mkp/mscwp.traineddata
combine_tessdata /tmp/mkp/mscwp. >/dev/null 2>&1 && cp /tmp/mkp/mscwp.traineddata td1/mscwp.traineddata
ls -la td1/mscwp.traineddata
