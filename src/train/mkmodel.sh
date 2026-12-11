#!/bin/bash
# checkpoint -> small int traineddata "mscw" (game word list instead of the big English dictionary)
mkdir -p td
lstmtraining --stop_training --continue_from ${1:-out2/mscw_checkpoint} --traineddata eng_best.traineddata --convert_to_int --model_output td/mscw.traineddata >/dev/null 2>&1
cp td/small-word-dawg td/mscw.lstm-word-dawg && combine_tessdata -o td/mscw.traineddata td/mscw.lstm-word-dawg >/dev/null 2>&1
ls -la td/mscw.traineddata
