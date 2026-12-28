# bot-new, mcp

Targets: mcp

## Outcomes

- Another AI labels a bot and asks for a new one.

## Scope boundaries

- In: reading, labelling, asking for one and forgetting it. Out: the question to Claude.

## Constraints

- What the person wrote does not leave the Mac but to their own phone, encrypted, and to who comes in by the door of the MCP.

## Prior decisions

- The one that waits is kept by main: whoever asks for it, there is one.

## Task breakdown

- The operations and what is seen of them.

## Verification criteria

- **MC14** (amended) These tools shall ask for leave: allow_agent, close_work, forget_work, clean_up_work, go_back; start_task, fix_lines; create_split, tell_task, work_to_jira, idea_to_jira, drop_idea, prepare_project; take_out_of_line, turn_line; comment_line, reply_thread, resolve_thread, react, approve_mr, merge_mr, apply_change, create_mr, update_branch, publish_draft, send_draft; add_target, report_failure, publish_report; new_bot, forget_new_bot, tell_bot, answer_bot, allow_bot, instruct_bot, add_routine, run_routine, turn_routine; save_automation, run_automation, turn_automation, delete_automation, limit_automations; set_skill, set_skills, create_skill, save_skill, copy_skill, delete_skill, change_plugin, add_marketplace; add_project, add_named_project, remove_project, set_project_carry, set_project_mode, clone_project, create_repository; set_notices, disconnect_forge, disconnect_jira; write_to_agent when its words, without control characters, begin with `!` or `/` or its agent is in auto mode; answer_question when it brings other words and the agent is in auto mode; and fix_target when it installs Node. No other tool that acts shall.
  Proof: src/main/mcp/tools.test.ts what asks for leave
- **MC25** Another AI shall read each bot's label and icon in `list_bots`, with the one that waits, change them with `label_bot`, ask for a new one with `new_bot`, that brings its own label or none, and forget it with `forget_new_bot`; the question of BT24 shall be left out, with why: it spends the person's plan for something the other AI already knows.
  Proof: src/main/mcp/tools.test.ts a bot is labelled and asked for from outside
