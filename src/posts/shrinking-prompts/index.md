---
title: Controlling prompt growth (and possibly overfitting) with regularization
description: Penalized prompts stayed about a quarter of the length of unpenalized ones with similar accuracy, over three runs each on two datasets.
date: 2026-12-29
section: Demos & Research
---

In a [prior post](/posts/price-on-every-word/), I had a [regularized prompt tuner](https://github.com/comadan/skills/tree/main/prompting/regularized-prompt-tuning) pay for length, odd wording and narrow rules. It kept its prompt at 115 words instead of 680, with roughly the same accuracy (if not slightly better).

I ran the experiment again on two datasets. Main findings:

- **Penalized prompts were about a quarter of the length, with similar accuracy.** They stayed around 140 to 160 words, while unpenalized ones grew to 550 to 750. On new examples, they did slightly better on SciEntsBank and slightly worse on MultiNLI.
- **On one dataset, regularized prompt tuning appeared to constrain overfitting.** On SciEntsBank, unpenalized validation accuracy kept increasing while test accuracy stayed flat. Penalized prompts showed no such gap, though the evidence is weak. On MultiNLI, neither version overfit.

Neither dataset has been ideal for studying overfitting with prompt tuning. Future studies will use tasks with more room to improve on a starting prompt, and give the tuner more information and freedom.

## Experiment

### Tasks

- **[MultiNLI](https://arxiv.org/abs/1704.05426):** does one sentence follow from another, contradict it, or neither? The prior post used this dataset too. I reran it from scratch with new test examples.
- **[SciEntsBank](https://github.com/myrosia/semeval-2013-task7):** is a student’s answer to a science question correct, contradictory or incorrect, given a reference answer?

### Tuning procedure

At each step, a tuner model sees examples the prompt got wrong and proposes one edit. The two versions differ in which edits they keep:

- **Unpenalized:** keep an edit if it raises training accuracy.
- **Penalized:** also charge for length, unnatural wording and narrow rules, and keep an edit only if it’s worth the cost. For example, 300 extra words cost 5 points of accuracy.

Each version ran three times per task for 30 steps, up from one run of 15 steps in the prior post. Haiku 5.5 runs the prompt and Sonnet 5.6 proposes the edits. The penalty weights are the starting weights from the prior post, with the first 200 words free.

### Dataset splits

Validation uses new examples from the same topics as training. Test uses topics that appear in neither. In MultiNLI, the topics are genres, such as travel or fiction.

| | Training | Validation | Test |
| --- | --- | --- | --- |
| MultiNLI | 400 examples from 5 genres | 500 examples, new premises, same 5 genres | 2,000 examples from 5 other genres |
| SciEntsBank | 400 answers from 12 science topics | 500 answers, new questions, same 12 topics | 4,225 answers from 3 other topics |

A prompt can improve on validation by learning about the training topics, without improving on test. The splits were random and not balanced by topic, so the mix differs slightly between training and validation. I scored the SciEntsBank test set in three batches and decided to combine them after seeing results. No prompt was tuned or picked on test.

## Results

Test accuracy and prompt length in words, averaged over three runs:

| | MultiNLI | Words | SciEntsBank | Words |
| --- | --- | --- | --- | --- |
| Starting prompt | 85.3% | 90 | 75.7% | 93 |
| Unpenalized, step 15 | 88.9% | 670 | 76.4% | 298 |
| Penalized, step 15 | 88.0% | 153 | 76.6% | 137 |
| Unpenalized, step 30 | 89.0% | 745 | 75.7% | 549 |
| Penalized, step 30 | 88.1% | 161 | 76.0% | 138 |

### MultiNLI

![Four line charts of MultiNLI accuracy and prompt length over 30 tuning steps, unpenalized against penalized](multinli-curves.svg)

Both versions improved quickly on validation and then leveled off, and the gains carried over to test. Unpenalized prompts did slightly better on test. There’s no sign of overfitting.

### SciEntsBank

![Four line charts of SciEntsBank accuracy and prompt length over 30 tuning steps, unpenalized against penalized](scientsbank-curves.svg)

These charts indicate behavior similar to classic control of overfitting with regularization. Without penalties, training and validation accuracy kept increasing and prompt length mushroomed, while test accuracy stayed flat. With penalties, validation and test accuracy stayed close together, and the prompts stayed short. Penalized prompts also did slightly better on test, though the difference is within the noise.

### Selected prompt

The penalized MultiNLI prompt with the best validation accuracy at step 15 scored 88.1% on test:

```text
Decide how a hypothesis relates to a premise.

- entailment: the premise by itself is enough to show that the hypothesis is true.
- contradiction: the hypothesis clashes with what the premise describes or suggests.
- neutral: the hypothesis adds something that could easily be true or false given the premise.

Each answer is equally valid. Read both as being about the same situation, and judge by the most natural reading, not by remote possibilities.
```

It has 109 words, including the short user prompt that wraps each example. The selected unpenalized prompt scored 88.3% with 469 words.

## Discussion

**Generalization.** On SciEntsBank, longer unpenalized prompts improved validation accuracy but not accuracy on new topics, which suggests overfitting. The evidence is weak: the effect is within the noise, and about half of the validation gain came from one question. MultiNLI showed no such effect.

**Room to improve.** I tried SciEntsBank because its lower starting accuracy suggested more room to improve, but tuning gained almost nothing on test. A future study will look into adjusting the tuning procedure to give it more information and freedom, and seek to find a more suitable dataset that might better highlight overfitting behaviors under a regularized constraint.

**Effect of penalties.** Penalties mainly shortened the edits the tuner proposed, from a median of 68 added words to 12. Only 7 of 180 edits proposed in penalized runs raised training accuracy and were then rejected on cost.

**Conclusion.** These early studies show that this regularization approach can work: prompts stayed about a quarter of the length with similar accuracy, and on one dataset the penalties appeared to constrain overfitting. More research is needed. The approach won’t suit every task, but it may help practitioners whose automatically tuned prompts grow out of control.

*SciEntsBank comes from [SemEval-2013 Task 7](https://aclanthology.org/S13-2045/) by Dzikovska, Nielsen and colleagues, licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). I removed repeated answers, then sampled and split the examples again.*
