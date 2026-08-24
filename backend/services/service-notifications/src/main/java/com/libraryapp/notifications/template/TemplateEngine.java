package com.libraryapp.notifications.template;

import java.util.Map;
import org.springframework.stereotype.Component;

/** Replaces {{placeholder}} tokens with values. */
@Component
public class TemplateEngine {

  public String render(String text, Map<String, String> vars) {
    if (text == null) {
      return "";
    }
    String out = text;
    for (Map.Entry<String, String> e : vars.entrySet()) {
      out = out.replace("{{" + e.getKey() + "}}", e.getValue() == null ? "" : e.getValue());
    }
    return out;
  }
}
