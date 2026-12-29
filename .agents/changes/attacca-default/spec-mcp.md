# mcp

## Prior decisions

- From outside nobody chooses the mode; what starts an agent that goes on alone waits for the person's yes, and its card says so (assumed). It replaces «From outside no agent starts in auto mode».

## Verification criteria

- **MC14** (amended) These tools shall ask for leave: allow_agent, close_work, forget_work, clean_up_work, go_back; start_task, fix_lines; create_split, tell_task, work_to_jira, idea_to_jira, drop_idea, prepare_project; take_out_of_line, turn_line; comment_line, reply_thread, resolve_thread, react, approve_mr, merge_mr, apply_change, create_mr, update_branch, publish_draft, send_draft; add_target, report_failure, publish_report; new_bot, forget_new_bot, tell_bot, answer_bot, allow_bot, instruct_bot, add_routine, run_routine, turn_routine; save_automation, run_automation, turn_automation, delete_automation, limit_automations; set_skill, set_skills, create_skill, save_skill, copy_skill, delete_skill, change_plugin, add_marketplace; add_project, add_named_project, remove_project, set_project_carry, set_project_mode, clone_project, create_repository; set_notices, disconnect_forge, disconnect_jira; write_to_agent when its words, without control characters, begin with `!` or `/` or its agent is in auto mode; answer_question when it brings other words and the agent is in auto mode; open_work when it brings a task, start_idea and line_up, which start an agent that goes on alone; and fix_target when it installs Node. No other tool that acts shall.
  Proof: src/main/mcp/tools.test.ts what asks for leave
- **MC15** (amended) When a tool that needs no leave is called while acting is on, the server shall call the window's handler with the same arguments and answer what it answers. No tool shall take `auto` from who calls, however deep, but in an automation, which is seen whole: a task asked from outside starts as Atril starts one.
  Proof: src/main/mcp/door.test.ts what needs no leave is done at once
  Proof: src/main/mcp/tools.test.ts from outside nobody chooses the mode
- **W1732** When open_work is called with a task, or start_idea or line_up are called, the server shall ask for leave (MC16) before anything starts; open_work without a task shall need none.
  Proof: src/main/mcp/door.test.ts an agent that goes on alone waits for the yes
  Proof: src/main/mcp/tools.test.ts the card of what goes on alone says so
