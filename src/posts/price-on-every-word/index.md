---
title: Regularized prompt training with hyperparameter search
description: Charging a prompt tuner for length, odd wording and narrow rules kept its prompt at 115 words instead of 680, with about the same score on new examples.
date: 2026-12-22
section: Demos & Research
---

Automatic prompt tuning is hill climbing: a model looks at what a prompt gets wrong, suggests an edit, and you keep the edit if the score goes up. In my experience it tends to disappoint. It overfits to the training data, and you end up with a really janky prompt: a long list of rules and exceptions that often doesn’t generalize well.

I’m not the only one. Decagon, which uses the popular optimizer GEPA, [found](https://decagon.ai/blog/optimizing-gepa-for-production) that it “has a tendency to overfit to training examples by encoding edge cases into increasingly verbose prompts.” The authors of [TextReg](https://arxiv.org/abs/2605.21318) describe the same pattern across prompt optimizers. In [a study of a research agent](https://arxiv.org/abs/2610.12601), a gain of 0.202 on validation shrank to 0.079 on new tasks, which the authors put down to picking winners from a small, noisy sample.

So I would often resort to tuning prompts by hand. I know. Who does that anymore? But for difficult prompting problems, I found that a human touch really helped. It can help to have a PhD in psychology, as talking to models is not that different from talking to people.

I’ve built a [prompt engineering skill](https://github.com/comadan/skills/blob/main/prompting/write-prompt/SKILL.md) that does help. It collects the common ways I’ve found to improve a prompt’s output, such as:

- **Keep it short.**
- **Stay conceptual.** Fix the kind of error, not the one example.
- **Put what matters most last.**
- **Watch for yea-saying.** Like people, models lean toward “yes”.

This is a decent starting point.

I’ve also built what I think is a better way to hill climb. Machine learning has a standard answer to overfitting, which is to make complexity cost something. I do the same with prompts: extra words, unnatural wording and one-off rules all count against the score, so every edit has to earn its place. In a first test, a tuned prompt of 115 words scored about the same on new examples as one of 680.

## Related work

[TextReg](https://arxiv.org/abs/2605.21318) is the closest work. It steers the tuner away from long prompts full of narrow rules with written feedback rather than a computed penalty. [CAPO](https://arxiv.org/abs/2504.16005) subtracts a length penalty from the score, which is where I got my starting price for length. [Madras and colleagues](https://arxiv.org/abs/2510.08413) study perplexity as a regularizer. What I’m trying is putting all three kinds of penalty in one cost, then searching for the weights as you would any other hyperparameters.

Decagon also treats length as something to regularize, with a hard limit. [Capping prompts at 1,500 characters](https://decagon.ai/blog/optimizing-gepa-for-production) made them about four times shorter and cost only 0.8% in performance.

## How the penalties work

The setup borrows its structure from classical machine learning:

![Diagram pairing each part of classical machine learning training with its prompt tuning counterpart](diagram.svg)

Each candidate prompt gets a cost, measured in accuracy points. It starts with the percentage of wrong answers, then adds:

- **Length:** a price for every extra word.
- **Unnatural wording:** a price for higher perplexity than the starting prompt, which means the text is harder for a language model to predict.
- **Instructions:** a price for each one-off special case, and a smaller one for each specific rule. Conceptual guidance is free. An LLM judge labels the instructions, and code does the counting.

One model, the tuner, proposes one edit at a time, after seeing a sample of failures and the itemized cost. Another model runs the prompt. An edit stays only if the total cost falls, and falls again when both versions are rescored.

## Experiment

I compared penalized and unpenalized tuning on [MultiNLI](https://arxiv.org/abs/1704.05426), where the model decides whether one sentence follows from another, contradicts it, or neither. One run had no penalties, one used my starting weights, and three used random weights from a small search:

- **Data:** 400 training, 500 validation and 1,000 test examples. The test examples came from genres the tuner never saw.
- **Steps:** 15 edits proposed per run. Each time, the tuner saw up to 12 failures and 4 correct answers from training.
- **Models:** Haiku 5.5 at low effort ran the prompt. Sonnet 5.6 proposed the edits at medium effort and judged the instructions at low effort.
- **Penalties:** my starting weights were 5 points per 300 words, 2 points per unit of extra perplexity (log scale, measured with GPT-2 Large), 1 point per one-off special case and 0.25 per specific rule.
- **Search:** the winner is whichever of the three search runs has the best plain accuracy on validation, with no penalties counted. The search runs also got 140 to 336 words free and a safety line that the tuner couldn’t edit, so they differ from the first two runs in more than the weights.

So with the starting weights, 300 more words have to fix at least 5% of the examples to be worth keeping.

## Results

![Line charts by tuning step. Unpenalized: training accuracy rose from 84.8% to 89.2%, while validation peaked at 90.6% at step 5 and ended at 88.8%. Search winner: training rose from 84.8% to 88.6%, while validation reached 89.8% at step 1 and ended at 89.4%. Length: the unpenalized prompt grew from 116 to 680 words, and the search winner to 239](training.svg)

*The prompt kept after each step, in grey without penalties and in blue with them. Words include the user prompt, and the other three penalized prompts ended at 115 to 178. For the validation curves, I rescored every kept prompt afterwards on the same 500 examples. Rescoring the same prompt moved its score by up to a point.*

Without penalties, validation accuracy slipped 1.8 points after step 5 while training accuracy and length kept growing. That’s a hint of overfitting at most, since it’s close to the noise. The search winner’s validation accuracy levelled off after its first edit.

![Dot chart of accuracy gains: the unpenalized run gained 4.6 points in training, 2.8 on validation and 1.2 on test, a wider gap between training and test than any penalized run](gains.svg)

*One run per setting: 400 training, 500 validation and 1,000 test examples. Gains are measured from the starting prompt’s average over several scorings, and validation uses each run’s original score, so they differ from the curves above by up to about a point.*

On test, all five tuned prompts are too close to call, at 86.8% to 87.3%. The starting prompt scored 85.6%.

The unpenalized prompt had the best training score, but no advantage on test. Its training score improved 3.4 points more than its test score. In the penalized runs, the difference was 0.7 to 2.4. That’s what you’d hope for from regularization, though it could still be noise. This is a small test, with one run of each setting, but I expect the results to hold.

These results don’t show that searching for weights helps. The search winner, at 239 words, scored 87.2% on test, about the same as my starting weights at 115 words.

The word counts cover the system prompt and the short user prompt that wraps each example. Here is the system prompt tuned with my starting weights, at 78 words:

```text
Decide how a hypothesis relates to a premise.

- entailment: an everyday reader would take the hypothesis to be true, given the premise.
- contradiction: that reader would take it to be false.
- neutral: it could easily be either, as with added details the premise gives no reason to believe.

Each answer is equally valid. Assume both describe the same situation: if their accounts do not fit together, that is a contradiction, even without an explicit denial.
```

Here is the search winner, picked on validation from the three search runs, at 160 words:

```text
Decide how a hypothesis relates to a premise. Each hypothesis was written by someone who was shown the premise and asked for a sentence that is either surely true, maybe true, or surely false. They wrote quickly and loosely. Work out which of the three they were trying to write from what they did to the premise: for surely true, writers usually reword, trim or generalise it; for maybe true, they invent a plausible detail; for surely false, they negate, reverse or swap a key fact.

- entailment: a reasonable reader of the premise would accept the hypothesis as a fair restatement or obvious takeaway, even if the wording is loose.
- contradiction: the hypothesis clashes with the premise's account, so a reasonable reader would not accept both as descriptions of the same thing.
- neutral: the hypothesis fits alongside the premise but adds something, such as a cause, motive or extra fact, that may or may not be true.
```

The unpenalized one found similar ideas, then kept going. Here it is in full, at 620 words:

```text
Decide how a hypothesis relates to a premise.

- entailment: the hypothesis is true if the premise is true.
- contradiction: the hypothesis is false if the premise is true.
- neutral: the premise does not settle whether the hypothesis is true.

Each answer is equally valid. Judge the overall meaning as an ordinary reader would, not by strict logical proof:

How these pairs were made: a person read the premise, often a fragment pulled out of a longer text or conversation, and was asked to write one new sentence about it that was either definitely true (entailment), possibly true (neutral) or definitely false (contradiction). Work out which of these three tasks the writer of the hypothesis was most likely doing. A writer doing the first usually rephrases or sums up the premise, often roughly. A writer doing the second usually invents a believable extra detail that the reader has no way to check. A writer doing the third usually states something that goes against the gist or tone of the premise, sometimes bluntly and with little overlap in wording.

- A hypothesis that is a fair, loose restatement or a natural inference from the premise is entailment, even if its wording is vaguer or less precise than the premise's, or it assumes the usual outcome of what is described. It must not claim more than the premise gives, however plausible the extra is. It is neutral rather than entailment if it noticeably raises the degree or certainty, widens one case into many or all, fills in what an unspecified reference is about, adds an opinion, feeling, motive or judgment of importance that the premise only hints at, or states as fact what the premise only reports someone as saying, writing or believing.
- A hypothesis that talks about the same situation but twists it, so that it gives an account that does not fit what the premise describes, is contradiction, even if the premise never explicitly denies it. This includes swapping a number, length of time, date, place or extent that the premise states for a clearly different one, even where strict logic would let both be true. Rounding or vaguer wording is not a swap.
- Neutral is for a hypothesis that adds separate information (such as a cause, purpose, amount, comparison or further event) that could easily be either true or false in the situation described.

Examples of where the lines fall:

- Premise: "The guard dog kept the yard safe for years." Hypothesis: "The dog scared off many burglars." -> neutral (burglars are a believable extra; the yard may have been safe without any turning up).
- Premise: "The club has firm rules on what members may wear and where they may smoke." Hypothesis: "The club has strict rules about what you can wear to dinner." -> neutral ("to dinner" is a new detail).
- Premise: "I never lose any sleep over whether my job is right or wrong, she said." Hypothesis: "She is comfortable doing her work." -> entailment (a rough rewording of the same attitude).
- Premise: "Spelling bees" Hypothesis: "Word contests." -> entailment (a short, loose summary is enough).
- Premise: "He sold the farm after the flood." Hypothesis: "He sold the farm because he was tired of his neighbors." -> neutral (an unmentioned reason may or may not also be true).
- Premise: "The museum will be closed for three years." Hypothesis: "The museum will be shut for three days." -> contradiction (the stated length of time has been swapped for a very different one).
- Premise: "uh-huh we got plenty of rain" Hypothesis: "Sorry, it has been completely dry." -> contradiction (goes against what the fragment says, however casual it is).
```

Its paragraph on how the pairs were made is a fair description of [how MultiNLI was collected](https://arxiv.org/abs/1704.05426). Nothing in the tuner’s instructions named the dataset. It looks as if the tuner was starting to fit the benchmark as well as the task. Penalties don’t prevent this: two of the three search runs, including the winner, added a shorter version of the same idea.

## What this doesn’t show

A test this size leaves some things open. I’ll cover more runs in a separate post.

- **The penalties haven’t been shown to improve accuracy.** The five tuned prompts are within 0.5 points of each other on test, well within noise.
- **The gain from tuning is small.** Averaged over the five tuned prompts it is 1.5 points, with a 95% interval of 0.1 to 2.9.
- **I can’t say which penalty matters.** Length alone might do all the work. So might simply telling the tuner to stay conceptual.

## When to use this

I’d save the penalties, and especially the search, for when you know or suspect that ordinary tuning isn’t working, or when a prompt that keeps growing longer is very likely to overfit. Penalized training can do worse, or not be worth the cost. On a second dataset, 12 easily confused intents from [BANKING77](https://arxiv.org/abs/2003.04807), my default penalties scored 2.1 points lower on test than no penalties (three runs each, 95% interval 0.6 to 3.5), and lower in training too, which looks like underfitting.

If you want to try it, the [regularized prompt tuning skill](https://github.com/comadan/skills/tree/main/prompting/regularized-prompt-tuning) is on GitHub.
