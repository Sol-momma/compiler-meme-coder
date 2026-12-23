// 自動生成: scripts/build_web_data.py（元: deck/meme-coder-presentation-v17.pptx, deck/meme-coder-presentation-script.docx）
export const DECK = {
 "intro": [
  "Meme Coder Presentation Script",
  "Speaking script and live demonstration guide for the 11-slide presentation.",
  "Speaker assignments: Speaker 1: slides 1–3. Speaker 2: slides 4–6. Speaker 3: slides 7–11. A second presenter operates the application during the demonstration."
 ],
 "slides": [
  {
   "n": 1,
   "image": "slides/slide-01.jpg",
   "slideTitle": "Code with your body. Compile with memes.",
   "title": "Introduction",
   "speaker": "Speaker 1",
   "parts": [
    {
     "kind": "text",
     "text": "Good morning, everyone. Today, we are going to introduce our final project, Meme Coder. Our team has three members. Meme Coder is a programming application that lets users enter commands by making poses in front of a camera. We use memes to make the connection between the poses and the commands easy to recognize."
    }
   ]
  },
  {
   "n": 2,
   "image": "slides/slide-02.jpg",
   "slideTitle": "What if a pose could write code?",
   "title": "Project idea",
   "speaker": "Speaker 1",
   "parts": [
    {
     "kind": "text",
     "text": "First, let’s look at the main idea. Usually, we type programming commands using a keyboard. In Meme Coder, we can also enter a command by copying the pose shown in a meme. The camera recognizes the pose, and the matching meme appears on the screen. Then, the application inserts a command template into the editor. The user can type the remaining values or conditions. When the program is ready, the user runs it using the RUN action or button."
    }
   ]
  },
  {
   "n": 3,
   "image": "slides/slide-03.jpg",
   "slideTitle": "What the code can do",
   "title": "What the code can do",
   "speaker": "Speaker 1",
   "parts": [
    {
     "kind": "text",
     "text": "Now, let’s look at what the code in our application can do. We can define variables, for example, by writing “set x equals three.” We can also use arithmetic operations, such as subtracting one from a variable. For decisions, we use if and else. For repeated actions, we use while and for loops. We can display results with print, and we can also write comments. These commands allow us to write small programs using the editor."
    }
   ]
  },
  {
   "n": 4,
   "image": "slides/slide-04.jpg",
   "slideTitle": "11 memes and gestures",
   "title": "Eleven memes and gestures",
   "speaker": "Speaker 2",
   "parts": [
    {
     "kind": "text",
     "text": "Our application has eleven actions. Each one has a meme and a matching pose. For PRINT, point both index fingers toward each other. For SET, touch your temple with one finger. For IF, put an index finger to your lips. For ELSE, hold a fist near your eye. For WHILE, press your palms together. For END, give two thumbs up. For ARRAY, put both hands on your head. For RUN, make a finger heart with both hands. For FOR, cross your arms. For plus one, raise one open hand above your head. For minus one, give a thumbs-down. Ten actions insert command templates, while RUN executes the program."
    }
   ]
  },
  {
   "n": 5,
   "image": "slides/slide-05.jpg",
   "slideTitle": "How the application is organized",
   "title": "Application organization",
   "speaker": "Speaker 2",
   "parts": [
    {
     "kind": "text",
     "text": "Next, let’s look at how the application is organized. There are three main parts. The first part is the camera and gesture recognition. MediaPipe detects points on the user’s hands and body, and the gesture module identifies an action. The second part is the code editor. It receives the command template, and the user completes the code. The third part is the language engine. When the user runs the program, the code is passed to the language-processing module. The application then displays the result and can also show an abstract syntax tree, or AST."
    }
   ]
  },
  {
   "n": 6,
   "image": "slides/slide-06.jpg",
   "slideTitle": "How the camera recognizes a pose",
   "title": "Pose recognition",
   "speaker": "Speaker 2",
   "parts": [
    {
     "kind": "text",
     "text": "Let’s look more closely at pose recognition. First, MediaPipe finds landmarks on the hands and body. Second, the gesture module checks those points and classifies the pose as an action. Finally, a stabilizer controls when the action is triggered. This helps the application avoid reacting to every small change in the camera image. Now that we have explained the system, we will show you how it works."
    }
   ]
  },
  {
   "n": 7,
   "image": "slides/slide-07.jpg",
   "slideTitle": "Meme Coder in action",
   "title": "Meme Coder in action",
   "speaker": "Speaker 3",
   "parts": [
    {
     "kind": "text",
     "text": "Before the live demonstration, here is a screenshot of the application. The camera view is on the left, and the code editor is on the right. The editor shows meme images in place of command keywords. Below it, the output area shows the result of the program: high, high, and low. Now, let’s see the application in action."
    }
   ]
  },
  {
   "n": 8,
   "image": "slides/slide-08.jpg",
   "slideTitle": "DEMO",
   "title": "Live demonstration",
   "speaker": "Speaker 3",
   "parts": [
    {
     "kind": "heading",
     "text": "Spoken introduction"
    },
    {
     "kind": "text",
     "text": "Now, we will demonstrate Meme Coder. First, we will use a pose to insert a command. Then, we will complete a short program with a while loop and an if statement. Finally, we will run the program and check the output."
    },
    {
     "kind": "heading",
     "text": "Demonstration steps"
    },
    {
     "kind": "step",
     "text": "Switch to the application and turn on the camera. Point out the camera view, code editor, and actions at the bottom of the screen."
    },
    {
     "kind": "step",
     "text": "Clear the editor. Press both palms together and hold the pose for about one second to insert a while template and show the matching meme. If you have just typed, wait briefly for gesture input to resume."
    },
    {
     "kind": "step",
     "text": "Add the initial assignment above the while statement. Complete the condition, and enter the if and else statements and the remaining lines so the editor contains:"
    },
    {
     "kind": "code",
     "text": "set x = 3\nwhile x > 0 :\n    if x > 1 :\n        print(\"high\")\n    else :\n        print(\"low\")\n    end\n    set x = x - 1\nend"
    },
    {
     "kind": "step",
     "text": "Press RUN or F5. Show the output: high, high, and low."
    },
    {
     "kind": "step",
     "text": "If the AST displays correctly, briefly open the AST tab. Return to the presentation and continue to slide 9."
    },
    {
     "kind": "text",
     "text": "If the camera does not work, use the corresponding keyboard shortcut as a backup."
    }
   ]
  },
  {
   "n": 9,
   "image": "slides/slide-09.jpg",
   "slideTitle": "Demo program",
   "title": "Demo program",
   "speaker": "Speaker 3",
   "parts": [
    {
     "kind": "text",
     "text": "This is the program we just demonstrated. First, we set x to three. The while loop runs as long as x is greater than zero. Inside the loop, the if statement checks whether x is greater than one. If it is, the program prints high. Otherwise, it prints low. After each iteration, the program subtracts one from x. For x equal to three, two, and one, the output is high, high, and low. The loop stops when x reaches zero."
    }
   ]
  },
  {
   "n": 10,
   "image": "slides/slide-10.jpg",
   "slideTitle": "Creativity and practical challenges",
   "title": "Creativity and practical challenges",
   "speaker": "Speaker 3",
   "parts": [
    {
     "kind": "text",
     "text": "The creative part of our project is the way users enter code. Instead of only typing commands, users can connect familiar meme poses with programming actions. Meme icons also appear in the editor, making the code more visual. One challenge is that the camera may recognize an unintended gesture while the user is typing. The application therefore pauses gesture input during typing. Another challenge is that a camera may not always work during a presentation. As a backup, the application also provides keyboard shortcuts."
    }
   ]
  },
  {
   "n": 11,
   "image": "slides/slide-11.jpg",
   "slideTitle": "Memes in. Programs out.",
   "title": "Conclusion",
   "speaker": "Speaker 3",
   "parts": [
    {
     "kind": "text",
     "text": "To summarize, Meme Coder uses poses and memes as a new way to enter programming commands. Behind the visual interface, the language engine parses and executes the code. Users can see the output and explore the structure of the program through the AST display. We hope our project makes programming and language concepts more engaging. Thank you for listening. Do you have any questions?"
    }
   ]
  }
 ]
};
